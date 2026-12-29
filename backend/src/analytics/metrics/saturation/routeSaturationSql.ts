// The SQL query of `calculateRouteSaturation`, one row per route:
// route_months       seats, passengers and occupancy of each route in each month
// monthly_intensity  adds the intensity of each month
// final SELECT       the three parts of each route for the whole year, and its nearly full flights
// The names that start with $ are filled from `businessConfig`.

export const routeSaturationSql = `--sql
    WITH route_months AS (
        SELECT
            origin_faa_code,
            -- The FAA code joins the two BTS codes of a destination that changed
            -- its code during the year. Airports abroad have only a BTS code.
            COALESCE(dest_faa_code, dest_bts_code) AS dest_code,
            year,
            month,
            SUM(seats) AS seats,
            SUM(passengers) AS passengers,
            SUM(departures) AS flights,
            -- A few small routes report slightly more passengers than seats.
            LEAST(100, 100 * SUM(passengers) / SUM(seats)) AS occupancy
        FROM bts_route_traffic
        -- Class F is scheduled passenger flights.
        WHERE service_class = 'F'
          AND list_contains($months, printf('%d-%02d', year, month))
          AND origin_faa_code IS NOT NULL
          -- A flight that lands where it took off is not a route.
          AND origin_bts_code <> dest_bts_code
        GROUP BY origin_faa_code, COALESCE(dest_faa_code, dest_bts_code), year, month
        HAVING SUM(seats) > 0
    ),
    monthly_intensity AS (
        SELECT
            *,
            100 * POWER(
                GREATEST(0, occupancy - $intensityStartsAt) / (100 - $intensityStartsAt),
                $intensityExponent
            ) AS intensity
        FROM route_months
    )
    SELECT
        origin_faa_code AS "originFaaCode",
        dest_code AS "destCode",
        CAST(SUM(seats) AS INTEGER) AS "seats",
        CAST(SUM(passengers) AS INTEGER) AS "passengers",
        LEAST(100, 100 * SUM(passengers) / SUM(seats)) AS "occupancy",
        -- The fixed order makes every run add the numbers in the same way.
        SUM(intensity * seats ORDER BY year, month) / SUM(seats) AS "intensity",
        -- Always out of the whole year, also for a route that flew only part of it.
        100 * COUNT(*) FILTER (occupancy >= $saturatedMonthFrom) / $monthsInYear AS "persistence",
        CAST(SUM(flights) AS INTEGER) AS "flights",
        -- COALESCE gives zero to a route without such a month.
        CAST(
            COALESCE(SUM(flights) FILTER (occupancy >= $nearlyFullFrom), 0) AS INTEGER
        ) AS "nearlyFullFlights"
    FROM monthly_intensity
    GROUP BY origin_faa_code, dest_code
    ORDER BY origin_faa_code, dest_code
`;
