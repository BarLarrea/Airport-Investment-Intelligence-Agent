// Creates the table `airport_codes`, a dictionary from BTS airport codes to FAA codes:
// 1. exact: the same code in both sources, with nearly the same coordinates.
// 2. geographic: only for codes without an exact match, a different code with
//    nearly the same coordinates.
// Only codes that appear in the traffic data are included. A code that matches
// more than one FAA airport is left out.

import type { DuckDBConnection } from "@duckdb/node-api";
import { businessConfig } from "../../config/businessConfig.js";

/** Creates the table `airport_codes` from `raw_bts_airports`, `raw_bts_traffic` and `faa_airports`. */
export async function createAirportCodes(connection: DuckDBConnection): Promise<void> {
    const firstTrafficYear = Math.min(...businessConfig.trafficYears);

    await connection.run(
        `--sql
        CREATE OR REPLACE TABLE airport_codes AS
        WITH traffic_codes AS (
            SELECT ORIGIN AS code FROM raw_bts_traffic
            UNION
            SELECT DEST FROM raw_bts_traffic
        ),
        -- A code can move to another airport over time, so only locations that were
        -- in effect during the traffic years are used. No thru date means still in effect.
        bts_locations AS (
            SELECT AIRPORT AS code, LATITUDE AS latitude, LONGITUDE AS longitude
            FROM raw_bts_airports
            WHERE AIRPORT IN (SELECT code FROM traffic_codes)
              AND (
                  AIRPORT_THRU_DATE IS NULL
                  OR STRPTIME(AIRPORT_THRU_DATE, '%m/%d/%Y %I:%M:%S %p') >= MAKE_DATE($firstTrafficYear, 1, 1)
              )
        ),
        same_location AS (
            SELECT DISTINCT bts_locations.code AS bts_code, faa_airports.faa_code
            FROM bts_locations
            JOIN faa_airports
              ON ABS(bts_locations.latitude - faa_airports.latitude) < $tolerance
             AND ABS(bts_locations.longitude - faa_airports.longitude) < $tolerance
        ),
        exact_matches AS (
            SELECT bts_code, faa_code
            FROM same_location
            WHERE bts_code = faa_code
        ),
        geographic_matches AS (
            SELECT bts_code, MIN(faa_code) AS faa_code
            FROM same_location
            WHERE bts_code NOT IN (SELECT bts_code FROM exact_matches)
            GROUP BY bts_code
            HAVING COUNT(*) = 1
        )
        SELECT bts_code, faa_code, 'exact' AS match_method FROM exact_matches
        UNION ALL
        SELECT bts_code, faa_code, 'geographic' AS match_method FROM geographic_matches
        ORDER BY bts_code
        `,
        {
            firstTrafficYear,
            tolerance: businessConfig.airportMatchToleranceDegrees
        }
    );
}
