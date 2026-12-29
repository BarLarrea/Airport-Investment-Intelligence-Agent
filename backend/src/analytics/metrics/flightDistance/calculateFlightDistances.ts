// Divides the departing flights of every airport into short, medium and long, from
// `bts_route_traffic`. It does this for all the flights, and also for scheduled passenger
// flights and for cargo flights, because at some airports they are very different.

import { listValue } from "@duckdb/node-api";
import { businessConfig } from "../../../config/businessConfig.js";
import { getConnection } from "../../../database/connection.js";
import { toPeriod, type Period } from "../period.js";
import { flightDistanceSql } from "./flightDistanceSql.js";

/** A longer flight than mediumUpToMiles is long. */
export interface DistanceLimits {
    shortUpToMiles: number;
    mediumUpToMiles: number;
}

/** Number of flights, and their percent of the flights of the same kind. */
export interface FlightShare {
    flights: number;
    /** Null when there are no flights of this kind at all. */
    percent: number | null;
}

export interface DistanceShares {
    totalFlights: number;
    short: FlightShare;
    medium: FlightShare;
    long: FlightShare;
}

export interface AirportFlightDistances {
    faaCode: string;
    /** Every departing flight, also cargo and charter flights. */
    allFlights: DistanceShares;
    scheduledPassengerFlights: DistanceShares;
    cargoFlights: DistanceShares;
}

export interface FlightDistances {
    period: Period;
    airports: AirportFlightDistances[];
}

/** One row of the SQL query. */
interface ClassFlights {
    faaCode: string;
    serviceClass: string;
    shortFlights: number;
    mediumFlights: number;
    longFlights: number;
}

/** Returns all the airports with departing flights, in the order of their codes. */
export async function calculateFlightDistances(limits: DistanceLimits): Promise<FlightDistances> {
    const { months } = businessConfig.flightDistance;

    const connection = getConnection();
    const result = await connection.runAndReadAll(flightDistanceSql, {
        months: listValue(months),
        shortUpToMiles: limits.shortUpToMiles,
        mediumUpToMiles: limits.mediumUpToMiles
    });
    const rows = result.getRowObjectsJson() as unknown as ClassFlights[];
    const rowsByAirport = Map.groupBy(rows, (row) => row.faaCode);

    const airports: AirportFlightDistances[] = [];
    for (const [faaCode, airportRows] of rowsByAirport) {
        // Class F is scheduled passenger flights. G and P are cargo flights.
        const passengerRows = airportRows.filter((row) => row.serviceClass === "F");
        const cargoRows = airportRows.filter((row) => ["G", "P"].includes(row.serviceClass));
        airports.push({
            faaCode,
            allFlights: calculateShares(airportRows),
            scheduledPassengerFlights: calculateShares(passengerRows),
            cargoFlights: calculateShares(cargoRows)
        });
    }
    return { period: toPeriod(months), airports };
}

/** Sums the flights of several service classes, and calculates the percent of each distance. */
function calculateShares(rows: ClassFlights[]): DistanceShares {
    let short = 0;
    let medium = 0;
    let long = 0;
    for (const row of rows) {
        short += row.shortFlights;
        medium += row.mediumFlights;
        long += row.longFlights;
    }

    const totalFlights = short + medium + long;
    return {
        totalFlights,
        short: toShare(short, totalFlights),
        medium: toShare(medium, totalFlights),
        long: toShare(long, totalFlights)
    };
}

function toShare(flights: number, totalFlights: number): FlightShare {
    if (totalFlights === 0) {
        return { flights, percent: null };
    }
    return { flights, percent: (100 * flights) / totalFlights };
}
