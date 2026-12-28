// Calculates the passenger growth of every airport, from `bts_route_traffic`:
// 1. Sums the departing passengers, seats and flights of the latest 12 months, and of
//    the same 12 months one year earlier.
// 2. Calculates the change of each one, in percent.
// Growth counts people who flew. It does not show how many more wanted to fly.

import { listValue, type DuckDBConnection } from "@duckdb/node-api";
import { businessConfig } from "../../config/businessConfig.js";
import { passengerGrowthSql } from "./passengerGrowthSql.js";

/** The totals of the two years, and the change between them. */
export interface YearlyChange {
    previousYear: number;
    latestYear: number;
    /** Below zero when there was a decline. Null when the previous year is 0. */
    growthPercent: number | null;
}

export interface AirportGrowth {
    faaCode: string;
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
export async function calculatePassengerGrowth(
    connection: DuckDBConnection
): Promise<PassengerGrowth> {
    const { months, previousMonths } = businessConfig.passengerGrowth;

    const result = await connection.runAndReadAll(passengerGrowthSql, {
        months: listValue(months),
        previousMonths: listValue(previousMonths)
    });
    const rows = result.getRowObjectsJson() as unknown as AirportTotals[];

    const airports = rows.map((row) => ({
        faaCode: row.faaCode,
        passengers: compareYears(row.previousPassengers, row.latestPassengers),
        seats: compareYears(row.previousSeats, row.latestSeats),
        flights: compareYears(row.previousFlights, row.latestFlights)
    }));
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
