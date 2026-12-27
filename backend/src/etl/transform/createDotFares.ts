// Transforms the raw DOT table `raw_dot_fares` into the clean table `dot_fares`,
// one row per pair of airports and quarter:
// 1. Adds the FAA code of both airports, from `airport_codes`.
// 2. Gives every column a clear name, for example nsmiles becomes distance_miles.
// 3. Rounds the average fare to cents.
// The order of the two airports has no meaning: both directions are counted together.

import type { DuckDBConnection } from "@duckdb/node-api";

/** Creates the clean table `dot_fares` from `raw_dot_fares` and `airport_codes`. */
export async function createDotFares(connection: DuckDBConnection): Promise<void> {
    await connection.run(
        `--sql
        CREATE OR REPLACE TABLE dot_fares AS
        SELECT
            fares.year,
            fares.quarter,
            fares.airport_1 AS airport_1_bts_code,
            codes_1.faa_code AS airport_1_faa_code,
            fares.airport_2 AS airport_2_bts_code,
            codes_2.faa_code AS airport_2_faa_code,
            CAST(fares.nsmiles AS INTEGER) AS distance_miles,
            fares.passengers AS passengers_per_day,
            ROUND(fares.fare, 2) AS average_fare_usd
        FROM raw_dot_fares AS fares
        LEFT JOIN airport_codes AS codes_1 ON codes_1.bts_code = fares.airport_1
        LEFT JOIN airport_codes AS codes_2 ON codes_2.bts_code = fares.airport_2
        ORDER BY fares.year, fares.quarter, fares.airport_1, fares.airport_2
        `
    );
}
