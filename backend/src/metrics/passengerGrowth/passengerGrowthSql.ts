// The SQL query of `calculatePassengerGrowth`, one row per departure airport:
// airport_months  passengers, seats and flights of each airport in each month
// final SELECT    the totals of the latest year and of the year before it
// The names that start with $ are filled from `businessConfig`.

export const passengerGrowthSql = `--sql
    WITH airport_months AS (
        SELECT
            origin_faa_code,
            printf('%d-%02d', year, month) AS year_month,
            SUM(passengers) AS passengers,
            SUM(seats) AS seats,
            SUM(departures) AS flights
        FROM bts_route_traffic
        -- Class F is scheduled passenger flights.
        WHERE service_class = 'F'
          AND origin_faa_code IS NOT NULL
          -- A flight that lands where it took off is not a route.
          AND origin_bts_code <> dest_bts_code
          -- Skips the few rows that report no seats.
          AND seats > 0
        GROUP BY origin_faa_code, year, month
    )
    SELECT
        origin_faa_code AS "faaCode",
        -- COALESCE turns a year without any flights into 0.
        CAST(COALESCE(SUM(passengers) FILTER (list_contains($previousMonths, year_month)), 0) AS INTEGER) AS "previousPassengers",
        CAST(COALESCE(SUM(passengers) FILTER (list_contains($months, year_month)), 0) AS INTEGER) AS "latestPassengers",
        CAST(COALESCE(SUM(seats) FILTER (list_contains($previousMonths, year_month)), 0) AS INTEGER) AS "previousSeats",
        CAST(COALESCE(SUM(seats) FILTER (list_contains($months, year_month)), 0) AS INTEGER) AS "latestSeats",
        CAST(COALESCE(SUM(flights) FILTER (list_contains($previousMonths, year_month)), 0) AS INTEGER) AS "previousFlights",
        CAST(COALESCE(SUM(flights) FILTER (list_contains($months, year_month)), 0) AS INTEGER) AS "latestFlights"
    FROM airport_months
    WHERE list_contains($months, year_month)
       OR list_contains($previousMonths, year_month)
    GROUP BY origin_faa_code
    ORDER BY origin_faa_code
`;
