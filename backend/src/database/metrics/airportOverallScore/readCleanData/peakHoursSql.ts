// The SQL query of `comparePeakHours`, one row per airport. It starts with the shared
// steps in `flightsSql.ts`, and then:
// scheduled_flights  every planned departure and arrival, with its hour
// hours              number of flights in each hour, and whether it is one of the busiest
// peak_hours         the list of the busiest hours
// hour_groups        excess taxi time in the busiest hours and in the other hours
// final SELECT       the difference between the two groups, in minutes and in percent
// The names that start with $ are filled from `businessConfig`.

import { flightsSql, taxiMovementsSql } from "../../../flightsSql.js";

export const peakHoursSql = `--sql
    WITH ${flightsSql}, ${taxiMovementsSql},
    -- Cancelled and diverted flights are included, because they were part of the plan.
    scheduled_flights AS (
        SELECT origin_faa_code AS faa_code, HOUR(scheduled_departure_time) AS hour FROM flights
        UNION ALL
        SELECT dest_faa_code, HOUR(scheduled_arrival_time) FROM flights
    ),
    hours AS (
        SELECT
            faa_code,
            hour,
            CAST(COUNT(*) AS INTEGER) AS flight_count,
            -- Between two equally busy hours, the earlier one comes first.
            ROW_NUMBER() OVER (PARTITION BY faa_code ORDER BY COUNT(*) DESC, hour) <= $peakHourCount AS is_peak
        FROM scheduled_flights
        WHERE faa_code IS NOT NULL AND hour IS NOT NULL
        GROUP BY faa_code, hour
    ),
    peak_hours AS (
        SELECT
            faa_code,
            LIST({'hour': CAST(hour AS INTEGER), 'scheduledFlightsPerYear': flight_count} ORDER BY hour) AS peak_hours
        FROM hours
        WHERE is_peak
        GROUP BY faa_code
    ),
    -- One row for the busiest hours of each airport, and one for its other hours.
    hour_groups AS (
        SELECT
            faa_code,
            is_peak,
            AVG(excess) FILTER (direction = 'in') AS in_excess,
            AVG(excess) FILTER (direction = 'out') AS out_excess,
            CAST(COUNT(*) FILTER (direction = 'in') AS INTEGER) AS in_movements,
            CAST(COUNT(*) FILTER (direction = 'out') AS INTEGER) AS out_movements,
            (in_excess + out_excess) / 2 AS excess
        FROM excess_movements
        JOIN hours USING (faa_code, hour)
        GROUP BY faa_code, is_peak
    )
    SELECT
        airports.faa_code,
        COALESCE(peak_hours.peak_hours, []) AS peak_hours,
        peak.in_excess AS peak_in_excess,
        peak.out_excess AS peak_out_excess,
        COALESCE(peak.in_movements, 0) AS peak_in_movements,
        COALESCE(peak.out_movements, 0) AS peak_out_movements,
        peak.excess AS peak_excess,
        other.in_excess AS other_in_excess,
        other.out_excess AS other_out_excess,
        COALESCE(other.in_movements, 0) AS other_in_movements,
        COALESCE(other.out_movements, 0) AS other_out_movements,
        other.excess AS other_excess,
        peak.excess - other.excess AS extra_minutes,
        -- NULLIF leaves the percentage empty when the other hours have no excess time.
        100 * (peak.excess - other.excess) / NULLIF(other.excess, 0) AS percent_change
    FROM airports
    LEFT JOIN peak_hours ON peak_hours.faa_code = airports.faa_code
    LEFT JOIN hour_groups AS peak ON peak.faa_code = airports.faa_code AND peak.is_peak
    LEFT JOIN hour_groups AS other ON other.faa_code = airports.faa_code AND NOT other.is_peak
    ORDER BY airports.faa_code
`;
