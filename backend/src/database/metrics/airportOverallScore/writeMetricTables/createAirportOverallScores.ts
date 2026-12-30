// Saves the results of `calculateOverallScore` in the table `airport_overall_scores`.

import { LIST, listValue, VARCHAR, type DuckDBConnection } from "@duckdb/node-api";
import type { AirportOverallScore } from "../../../../analytics/metrics/airportOverallScore/calculateOverallScore.js";
import type { Period } from "../../../../analytics/metrics/period.js";
import { insertRow } from "./insertRow.js";

/** Creates the table `airport_overall_scores`, one row per airport. */
export async function createAirportOverallScores(
    connection: DuckDBConnection,
    period: Period,
    airports: AirportOverallScore[]
): Promise<void> {
    // The overall score is empty (NULL) when one of its parts is missing. `missing_data`
    // holds the reasons, and is an empty list when nothing is missing.
    await connection.run(`--sql
        CREATE OR REPLACE TABLE airport_overall_scores (
            faa_code VARCHAR PRIMARY KEY,
            period_from VARCHAR NOT NULL,
            period_to VARCHAR NOT NULL,
            score DOUBLE,
            saturation_score DOUBLE NOT NULL,
            operational_pressure_score DOUBLE,
            passenger_growth_score DOUBLE,
            missing_data VARCHAR[] NOT NULL,
            passengers INTEGER NOT NULL
        )
    `);

    const listTypes = { missing_data: LIST(VARCHAR) };
    for (const airport of airports) {
        const { scoreParts } = airport;
        const row = {
            faa_code: airport.faaCode,
            period_from: period.from,
            period_to: period.to,
            score: airport.score,
            saturation_score: scoreParts.saturation,
            operational_pressure_score: scoreParts.operationalPressure,
            passenger_growth_score: scoreParts.passengerGrowth,
            missing_data: listValue(airport.missingData),
            passengers: airport.passengers
        };
        await insertRow(connection, "airport_overall_scores", row, listTypes);
    }
}
