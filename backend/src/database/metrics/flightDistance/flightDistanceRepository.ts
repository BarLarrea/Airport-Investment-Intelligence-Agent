// Reads the clean table `bts_route_traffic`, for dividing the flights by their distance.
// The months and the limits come from the calculation that calls it.

import { listValue } from "@duckdb/node-api";
import { getConnection } from "../../connection.js";
import { flightDistanceSql } from "./flightDistanceSql.js";

/** The departing flights of one airport in one service class, by distance. */
export interface ClassFlights {
    faaCode: string;
    serviceClass: string;
    shortFlights: number;
    mediumFlights: number;
    longFlights: number;
}

/** Returns the number of flights in each distance, for every airport and service class. */
export async function findFlightsByDistance(
    months: string[],
    shortUpToMiles: number,
    mediumUpToMiles: number
): Promise<ClassFlights[]> {
    const connection = getConnection();
    const result = await connection.runAndReadAll(flightDistanceSql, {
        months: listValue(months),
        shortUpToMiles,
        mediumUpToMiles
    });
    const rows = result.getRowObjectsJson();
    return rows as unknown as ClassFlights[];
}
