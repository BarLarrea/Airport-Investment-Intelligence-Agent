// SQL steps that several measures start with, so each rule is written only once.
// They go right after WITH, before the steps of the measure itself.

/** The flights of the 12 months, the ones that were completed, and the list of airports. */
export const flightsSql = `
    flights AS (
        SELECT * FROM bts_flights
        WHERE list_contains($months, STRFTIME(flight_date, '%Y-%m'))
    ),
    completed_flights AS (
        SELECT * FROM flights
        WHERE NOT is_cancelled AND NOT is_diverted
    ),
    airports AS (
        SELECT origin_faa_code AS faa_code FROM flights WHERE origin_faa_code IS NOT NULL
        UNION
        SELECT dest_faa_code FROM flights WHERE dest_faa_code IS NOT NULL
    )`;

/** Every taxi, with the minutes above the baseline of its airport. Comes after `flightsSql`. */
export const taxiMovementsSql = `
    -- Every flight is two movements: a taxi out at the origin and a taxi in at the destination.
    movements AS (
        SELECT
            origin_faa_code AS faa_code,
            'out' AS direction,
            taxi_out_minutes AS taxi_minutes,
            HOUR(scheduled_departure_time) AS hour
        FROM completed_flights
        WHERE origin_faa_code IS NOT NULL AND taxi_out_minutes > 0
        UNION ALL
        SELECT
            dest_faa_code,
            'in',
            taxi_in_minutes,
            HOUR(scheduled_arrival_time)
        FROM completed_flights
        WHERE dest_faa_code IS NOT NULL AND taxi_in_minutes > 0
    ),
    -- The taxi time when the way is nearly free, for each airport and direction.
    baselines AS (
        SELECT
            faa_code,
            direction,
            QUANTILE_DISC(taxi_minutes, $baselinePercentile) AS baseline
        FROM movements
        GROUP BY faa_code, direction
    ),
    excess_movements AS (
        SELECT
            faa_code,
            direction,
            hour,
            baseline,
            -- A taxi faster than the baseline counts as zero, not as time gained.
            GREATEST(0, taxi_minutes - baseline) AS excess
        FROM movements
        JOIN baselines USING (faa_code, direction)
    )`;
