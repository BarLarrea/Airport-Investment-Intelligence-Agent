// Transforms the raw FAA table `raw_faa_airports` into the clean table `faa_airports`:
// 1. Gives every column a clear name, for example STATE_CODE becomes state.
// 2. Turns the use code (PU = public, PR = private) into is_public_use, true or false.
// 3. Turns the effective date from text (2026/11/26) into a real date.
// No airports are removed, and all other values stay as the FAA delivered them.

import type { DuckDBConnection } from "@duckdb/node-api";

/** Creates the clean table `faa_airports` from `raw_faa_airports`, one row per airport. */
export async function createFaaAirports(connection: DuckDBConnection): Promise<void> {
    // STRPTIME reads the date text by its format, and fails on any other format.
    await connection.run(
        `--sql
        CREATE OR REPLACE TABLE faa_airports AS
        SELECT
            ARPT_ID AS faa_code,
            ICAO_ID AS icao_code,
            SITE_NO AS site_number,
            ARPT_NAME AS name,
            CITY AS city,
            STATE_CODE AS state,
            LAT_DECIMAL AS latitude,
            LONG_DECIMAL AS longitude,
            FACILITY_USE_CODE = 'PU' AS is_public_use,
            FAR_139_TYPE_CODE AS part_139_certificate,
            CAST(STRPTIME(EFF_DATE, '%Y/%m/%d') AS DATE) AS effective_date
        FROM raw_faa_airports
        `
    );
}
