import type { DuckDBConnection } from "@duckdb/node-api";
import { faaAirportsConfig } from "../../../config/sources/faaAirportsConfig.js";

/** Loads the raw FAA file into the table `raw_faa_airports`, one row per airport. */
export async function loadRawFaaAirports(connection: DuckDBConnection): Promise<void> {
    // The file is one JSON object with a `features` list. Each feature holds one
    // airport under `attributes`. UNNEST turns the list into rows.
    await connection.run(
        `--sql
        CREATE OR REPLACE TABLE raw_faa_airports AS
        SELECT airport.*
        FROM (
            SELECT UNNEST(features).attributes AS airport
            FROM read_json($rawFile, columns = {
                features: 'STRUCT(attributes STRUCT(
                    SITE_NO VARCHAR,
                    ARPT_ID VARCHAR,
                    ICAO_ID VARCHAR,
                    ARPT_NAME VARCHAR,
                    CITY VARCHAR,
                    STATE_CODE VARCHAR,
                    LAT_DECIMAL DOUBLE,
                    LONG_DECIMAL DOUBLE,
                    FACILITY_USE_CODE VARCHAR,
                    FAR_139_TYPE_CODE VARCHAR,
                    EFF_DATE VARCHAR
                ))[]'
            })
        )
        `,
        { rawFile: faaAirportsConfig.rawFile }
    );
}
