// The SQL query of `compareClosureDays`, always one row for one airport: the average NAS delay
// on the days when a runway was closed, and on the other days. The flights come from the
// shared steps in `flightsSql.ts`.
// The names that start with $ are filled by the calculation.

import { flightsSql } from "../../flightsSql.js";

export const closureDaysSql = `--sql
    WITH ${flightsSql},
    arrivals AS (
        SELECT
            COALESCE(air_system_delay_minutes, 0) AS delay,
            EXISTS (
                SELECT 1 FROM faa_runway_closures AS closures
                WHERE closures.faa_code = $faaCode
                  AND flight_date BETWEEN closures.start_date AND closures.end_date
            ) AS is_closure_day
        FROM completed_flights
        WHERE dest_faa_code = $faaCode
    )
    SELECT
        AVG(delay) FILTER (is_closure_day) AS closure_days,
        AVG(delay) FILTER (NOT is_closure_day) AS other_days
    FROM arrivals
`;
