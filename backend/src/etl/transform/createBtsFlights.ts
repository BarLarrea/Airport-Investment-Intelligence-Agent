// Transforms the raw on-time table `raw_bts_on_time` into the clean table `bts_flights`,
// one row per flight:
// 1. Adds the FAA code of the origin and destination, from `airport_codes`.
// 2. Gives every column a clear name, for example TAXI_OUT becomes taxi_out_minutes.
// 3. Turns text into real dates and times, and 0/1 flags into true or false.
// 4. Turns the cancellation code into words, for example B becomes weather.
// 5. Drops columns that are not needed: DUP, which validation already checked, and
//    DEP_DEL15 and ARR_DEL15, which follow from the delay in minutes.
// No flights are removed. Cancelled flights stay, with empty values for what did not happen.

import type { DuckDBConnection } from "@duckdb/node-api";

/** Creates the clean table `bts_flights` from `raw_bts_on_time` and `airport_codes`. */
export async function createBtsFlights(connection: DuckDBConnection): Promise<void> {
    // Times are in the local time of the airport. BTS writes midnight as 2400, and
    // to_time turns it into 00:00. A negative delay means the flight was early.
    await connection.run(
        `--sql
        CREATE OR REPLACE TEMP MACRO to_time(hhmm) AS
            CAST(STRPTIME(REPLACE(hhmm, '2400', '0000'), '%H%M') AS TIME)
        `
    );
    await connection.run(
        `--sql
        CREATE OR REPLACE TABLE bts_flights AS
        SELECT
            CAST(STRPTIME(flight.FL_DATE, '%m/%d/%Y %I:%M:%S %p') AS DATE) AS flight_date,
            flight.OP_UNIQUE_CARRIER AS carrier_code,
            flight.ORIGIN AS origin_bts_code,
            origin.faa_code AS origin_faa_code,
            flight.DEST AS dest_bts_code,
            dest.faa_code AS dest_faa_code,

            to_time(flight.CRS_DEP_TIME) AS scheduled_departure_time,
            to_time(flight.DEP_TIME) AS actual_departure_time,
            CAST(flight.DEP_DELAY AS INTEGER) AS departure_delay_minutes,
            CAST(flight.TAXI_OUT AS INTEGER) AS taxi_out_minutes,

            to_time(flight.CRS_ARR_TIME) AS scheduled_arrival_time,
            to_time(flight.ARR_TIME) AS actual_arrival_time,
            CAST(flight.ARR_DELAY AS INTEGER) AS arrival_delay_minutes,
            CAST(flight.TAXI_IN AS INTEGER) AS taxi_in_minutes,

            flight.CANCELLED = 1 AS is_cancelled,
            CASE flight.CANCELLATION_CODE
                WHEN 'A' THEN 'carrier'
                WHEN 'B' THEN 'weather'
                WHEN 'C' THEN 'air_system'
                WHEN 'D' THEN 'security'
            END AS cancellation_reason,
            flight.DIVERTED = 1 AS is_diverted,

            -- Causes of the arrival delay. Empty unless the flight arrived at least 15 minutes late.
            CAST(flight.CARRIER_DELAY AS INTEGER) AS carrier_delay_minutes,
            CAST(flight.WEATHER_DELAY AS INTEGER) AS weather_delay_minutes,
            CAST(flight.NAS_DELAY AS INTEGER) AS air_system_delay_minutes,
            CAST(flight.SECURITY_DELAY AS INTEGER) AS security_delay_minutes,
            CAST(flight.LATE_AIRCRAFT_DELAY AS INTEGER) AS late_aircraft_delay_minutes
        FROM raw_bts_on_time AS flight
        LEFT JOIN airport_codes AS origin ON origin.bts_code = flight.ORIGIN
        LEFT JOIN airport_codes AS dest ON dest.bts_code = flight.DEST
        `
    );
}
