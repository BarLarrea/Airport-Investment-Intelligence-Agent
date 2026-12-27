// Transforms the raw T-100 table `raw_bts_traffic` into the clean table `bts_route_traffic`:
// 1. Removes rows without flights (zero departures).
// 2. Merges rows of the same month, route, carrier and service class into one row,
//    by summing their flights, seats and passengers.
// 3. Adds the FAA code of the origin and destination, from `airport_codes`. The FAA
//    code is empty for airports outside the FAA list, such as London (LHR).
// Cargo flights are kept.

import type { DuckDBConnection } from "@duckdb/node-api";

/**
 * Creates the clean table `bts_route_traffic`, one row per month, route, carrier
 * and service class.
 */
export async function createBtsRouteTraffic(connection: DuckDBConnection): Promise<void> {
    // CLASS is F or L for scheduled and non-scheduled passenger flights, and
    // G or P for scheduled and non-scheduled cargo flights.
    // GROUP BY ALL groups by every column that is not summed.
    await connection.run(
        `--sql
        CREATE OR REPLACE TABLE bts_route_traffic AS
        SELECT
            traffic.YEAR AS year,
            traffic.MONTH AS month,
            traffic.ORIGIN AS origin_bts_code,
            origin.faa_code AS origin_faa_code,
            traffic.DEST AS dest_bts_code,
            dest.faa_code AS dest_faa_code,
            traffic.DEST_CITY_NAME AS dest_city,
            traffic.UNIQUE_CARRIER AS carrier_code,
            traffic.CLASS AS service_class,
            CAST(traffic.DISTANCE AS INTEGER) AS distance_miles,
            CAST(SUM(traffic.DEPARTURES_PERFORMED) AS INTEGER) AS departures,
            CAST(SUM(traffic.SEATS) AS INTEGER) AS seats,
            CAST(SUM(traffic.PASSENGERS) AS INTEGER) AS passengers
        FROM raw_bts_traffic AS traffic
        LEFT JOIN airport_codes AS origin ON origin.bts_code = traffic.ORIGIN
        LEFT JOIN airport_codes AS dest ON dest.bts_code = traffic.DEST
        WHERE traffic.DEPARTURES_PERFORMED > 0
        GROUP BY ALL
        ORDER BY year, month, origin_bts_code, dest_bts_code, carrier_code, service_class
        `
    );
}
