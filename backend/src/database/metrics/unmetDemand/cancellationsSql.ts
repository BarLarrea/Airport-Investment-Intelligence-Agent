// The SQL query of `calculateCancellations`, one row per arrival airport: the planned flights,
// the cancelled ones, and the ones that were cancelled because of the aviation system.
// The names that start with $ are filled from `businessConfig`.

export const cancellationsSql = `--sql
    SELECT
        dest_faa_code,
        CAST(COUNT(*) AS INTEGER) AS planned,
        CAST(COUNT(*) FILTER (is_cancelled) AS INTEGER) AS cancelled,
        CAST(COUNT(*) FILTER (
            is_cancelled AND cancellation_reason = 'air_system'
        ) AS INTEGER) AS by_air_system
    FROM bts_flights
    WHERE list_contains($months, STRFTIME(flight_date, '%Y-%m'))
      AND dest_faa_code IS NOT NULL
    GROUP BY dest_faa_code
    ORDER BY dest_faa_code
`;
