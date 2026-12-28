// Calculates the passenger growth of every airport, from `bts_route_traffic`:
// 1. Sums the departing passengers, seats and flights of the latest 12 months, and of
//    the same 12 months one year earlier.
// 2. Calculates the change of each one, in percent.
// 3. Turns the change in passengers into a score from 0 to 100, where 50 is no change.
//    The scale is in `businessConfig`.
// Growth counts people who flew. It does not show how many more wanted to fly.

import { listValue } from "@duckdb/node-api";
import { businessConfig } from "../../config/businessConfig.js";
import { getConnection } from "../../database/connection.js";
import { passengerGrowthSql } from "./passengerGrowthSql.js";

/** The totals of the two years, and the change between them. */
export interface YearlyChange {
    previousYear: number;
    latestYear: number;
    /** Below zero when there was a decline. Null when the previous year is 0. */
    growthPercent: number | null;
}

/** The score of one airport, with the changes that explain it. */
export interface AirportGrowth {
    faaCode: string;
    /** From 0 to 100, or null when there were no passengers in the previous year. */
    score: number | null;
    passengers: YearlyChange;
    seats: YearlyChange;
    flights: YearlyChange;
}

export interface PassengerGrowth {
    latestPeriod: { from: string; to: string };
    previousPeriod: { from: string; to: string };
    airports: AirportGrowth[];
}

/** One row of the SQL query. */
interface AirportTotals {
    faaCode: string;
    previousPassengers: number;
    latestPassengers: number;
    previousSeats: number;
    latestSeats: number;
    previousFlights: number;
    latestFlights: number;
}

/** Returns all the airports with scheduled passenger flights, from the highest passenger growth to the lowest. */
export async function calculatePassengerGrowth(): Promise<PassengerGrowth> {
    const { months, previousMonths } = businessConfig.passengerGrowth;

    const connection = getConnection();
    const result = await connection.runAndReadAll(passengerGrowthSql, {
        months: listValue(months),
        previousMonths: listValue(previousMonths)
    });
    const rows = result.getRowObjectsJson() as unknown as AirportTotals[];

    const airports = rows.map((row) => {
        const passengers = compareYears(row.previousPassengers, row.latestPassengers);
        return {
            faaCode: row.faaCode,
            score: toScore(passengers.growthPercent),
            passengers,
            seats: compareYears(row.previousSeats, row.latestSeats),
            flights: compareYears(row.previousFlights, row.latestFlights)
        };
    });
    airports.sort(compareByGrowth);

    return {
        latestPeriod: toPeriod(months),
        previousPeriod: toPeriod(previousMonths),
        airports
    };
}

function compareYears(previousYear: number, latestYear: number): YearlyChange {
    const growthPercent =
        previousYear === 0 ? null : (100 * (latestYear - previousYear)) / previousYear;
    return { previousYear, latestYear, growthPercent };
}

/** No change is 50 points. Growth adds points and a decline takes them away, at the same rate. */
function toScore(growthPercent: number | null): number | null {
    if (growthPercent === null) {
        return null;
    }
    const { fullScorePercent } = businessConfig.passengerGrowth;
    const score = 50 + (50 * growthPercent) / fullScorePercent;
    return Math.min(100, Math.max(0, score));
}

/** Airports without a growth percentage are last. The same growth is ordered by the airport code. */
function compareByGrowth(a: AirportGrowth, b: AirportGrowth): number {
    // The lowest possible growth is -100, so -101 is always last.
    const growthA = a.passengers.growthPercent ?? -101;
    const growthB = b.passengers.growthPercent ?? -101;
    return growthB - growthA || (a.faaCode < b.faaCode ? -1 : 1);
}

function toPeriod(months: string[]): { from: string; to: string } {
    return { from: months[0]!, to: months[months.length - 1]! };
}
