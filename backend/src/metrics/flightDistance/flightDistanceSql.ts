// The SQL query of `calculateFlightDistances`, one row per departure airport and service class.
// It counts flights, not rows: one row of the table holds all the flights of a carrier on a
// route in a month.
// The names that start with $ are filled by the calculation.

export const flightDistanceSql = `--sql
    SELECT
        origin_faa_code AS "faaCode",
        service_class AS "serviceClass",
        -- COALESCE turns a distance without any flights into 0.
        CAST(COALESCE(SUM(departures) FILTER (
            distance_miles <= $shortUpToMiles
        ), 0) AS INTEGER) AS "shortFlights",
        CAST(COALESCE(SUM(departures) FILTER (
            distance_miles > $shortUpToMiles AND distance_miles <= $mediumUpToMiles
        ), 0) AS INTEGER) AS "mediumFlights",
        CAST(COALESCE(SUM(departures) FILTER (
            distance_miles > $mediumUpToMiles
        ), 0) AS INTEGER) AS "longFlights"
    FROM bts_route_traffic
    WHERE list_contains($months, printf('%d-%02d', year, month))
      AND origin_faa_code IS NOT NULL
      -- A flight that lands where it took off is not a route.
      AND origin_bts_code <> dest_bts_code
    GROUP BY origin_faa_code, service_class
    ORDER BY origin_faa_code, service_class
`;
