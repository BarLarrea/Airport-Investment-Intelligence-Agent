// Transforms the raw table `raw_faa_runway_closures` into the clean table `faa_runway_closures`:
// 1. Turns the impact letter of the FAA into a word. Y is "moderate": delays of 16 to 45
//    minutes. R is "high": delays of more than 45 minutes.
// 2. Adds are_dates_planned: true when the closure had not ended yet when the report was
//    published, so its real dates can be different.

import type { DuckDBConnection } from "@duckdb/node-api";

/** Creates the clean table `faa_runway_closures`, one row per closure. */
export async function createFaaRunwayClosures(connection: DuckDBConnection): Promise<void> {
    await connection.run(
        `--sql
        CREATE OR REPLACE TABLE faa_runway_closures AS
        SELECT
            airport AS faa_code,
            runways,
            start_date,
            end_date,
            CASE impact
                WHEN 'Y' THEN 'moderate'
                WHEN 'R' THEN 'high'
            END AS expected_impact,
            end_date > report_date AS are_dates_planned,
            source_url
        FROM raw_faa_runway_closures
        `
    );
}
