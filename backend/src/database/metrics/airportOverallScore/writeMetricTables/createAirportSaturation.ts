// Saves the results of `calculateSaturation` in the table `airport_saturation`.

import type { DuckDBConnection } from "@duckdb/node-api";
import type { Period } from "../../../../analytics/metrics/period.js";
import type { AirportSaturation } from "../../../../analytics/metrics/airportOverallScore/saturation/calculateSaturation.js";
import { insertRow } from "./insertRow.js";

/** Creates the table `airport_saturation`, one row per airport. */
export async function createAirportSaturation(
    connection: DuckDBConnection,
    period: Period,
    airports: AirportSaturation[]
): Promise<void> {
    await connection.run(`--sql
        CREATE OR REPLACE TABLE airport_saturation (
            faa_code VARCHAR PRIMARY KEY,
            period_from VARCHAR NOT NULL,
            period_to VARCHAR NOT NULL,
            score DOUBLE NOT NULL,
            occupancy DOUBLE NOT NULL,
            intensity DOUBLE NOT NULL,
            persistence DOUBLE NOT NULL,
            route_count INTEGER NOT NULL,
            seats INTEGER NOT NULL,
            passengers INTEGER NOT NULL
        )
    `);

    for (const airport of airports) {
        await insertRow(connection, "airport_saturation", {
            faa_code: airport.faaCode,
            period_from: period.from,
            period_to: period.to,
            score: airport.score,
            occupancy: airport.occupancy,
            intensity: airport.intensity,
            persistence: airport.persistence,
            route_count: airport.routeCount,
            seats: airport.seats,
            passengers: airport.passengers
        });
    }
}
