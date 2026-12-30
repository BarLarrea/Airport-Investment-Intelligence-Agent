// The SQL query of `calculateNasDelay`, one row per airport. The flights come from the
// shared steps in `flightsSql.ts`, and here they are grouped by where they landed.
// The names that start with $ are filled from `businessConfig`.

import { flightsSql } from "../../../flightsSql.js";

export const nasDelaySql = `--sql
    WITH ${flightsSql}
    SELECT
        airports.faa_code,
        CAST(COALESCE(SUM(air_system_delay_minutes), 0) AS INTEGER) AS total_minutes,
        CAST(COUNT(dest_faa_code) AS INTEGER) AS arrivals,
        -- NULLIF leaves the result empty when there are no arrivals.
        total_minutes / NULLIF(arrivals, 0) AS minutes_per_arrival,
        CAST(COUNT(air_system_delay_minutes) AS INTEGER) AS with_cause,
        CAST(COUNT(*) FILTER (
            arrival_delay_minutes >= $delayCauseFrom AND air_system_delay_minutes IS NULL
        ) AS INTEGER) AS late_without_cause
    FROM airports
    LEFT JOIN completed_flights ON completed_flights.dest_faa_code = airports.faa_code
    GROUP BY airports.faa_code
    ORDER BY airports.faa_code
`;
