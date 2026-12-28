// Calculates the saturation score of every airport, from `bts_route_traffic`:
// 1. Sums the seats and passengers of all the carriers, for each route and month.
// 2. Calculates the occupancy of each month, and its intensity: 0 up to 80% occupancy,
//    then rising faster and faster up to 100.
// 3. Calculates three parts for each route: yearly occupancy, intensity, and persistence
//    (the share of the 12 months with at least 85% occupancy).
// 4. Averages the routes of each airport, weighted by their seats in the year, so a tiny
//    route with full flights has little effect.
// 5. Combines the three parts into one score. The weights are in `businessConfig`.
// A high score means that the seats on offer are nearly full. It does not prove that
// more people want to fly, or that the airport needs to expand.

import { listValue, type DuckDBConnection } from "@duckdb/node-api";
import { businessConfig } from "../config/businessConfig.js";

/** The saturation score of one airport, with the parts that explain it. All from 0 to 100. */
export interface AirportSaturation {
    faaCode: string;
    routeCount: number;
    seats: number;
    passengers: number;
    occupancy: number;
    intensity: number;
    persistence: number;
    score: number;
}

/** Returns all the airports with scheduled passenger flights, from the highest score to the lowest. */
export async function calculateSaturation(
    connection: DuckDBConnection
): Promise<AirportSaturation[]> {
    const {
        months,
        weights,
        intensityStartsAt,
        intensityExponent,
        saturatedMonthFrom
    } = businessConfig.saturation;

    // Class F is scheduled passenger flights.
    // ORDER BY inside SUM makes every run add the numbers in the same order, so the
    // result is always exactly the same.
    const result = await connection.runAndReadAll(
        `--sql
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
                -- A few small routes report slightly more passengers than seats.
                LEAST(100, 100 * SUM(passengers) / SUM(seats)) AS occupancy
            FROM bts_route_traffic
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
        ),
        routes AS (
            SELECT
                origin_faa_code,
                dest_code,
                SUM(seats) AS seats,
                SUM(passengers) AS passengers,
                LEAST(100, 100 * SUM(passengers) / SUM(seats)) AS occupancy,
                SUM(intensity * seats ORDER BY year, month) / SUM(seats) AS intensity,
                -- Always out of the whole year, also for a route that flew only part of it.
                100 * COUNT(*) FILTER (occupancy >= $saturatedMonthFrom) / $monthsInYear AS persistence
            FROM monthly_intensity
            GROUP BY origin_faa_code, dest_code
        ),
        airports AS (
            SELECT
                origin_faa_code,
                COUNT(*) AS route_count,
                SUM(seats) AS seats,
                SUM(passengers) AS passengers,
                SUM(occupancy * seats ORDER BY dest_code) / SUM(seats) AS occupancy,
                SUM(intensity * seats ORDER BY dest_code) / SUM(seats) AS intensity,
                SUM(persistence * seats ORDER BY dest_code) / SUM(seats) AS persistence
            FROM routes
            GROUP BY origin_faa_code
        )
        SELECT
            origin_faa_code AS "faaCode",
            CAST(route_count AS INTEGER) AS "routeCount",
            CAST(seats AS INTEGER) AS "seats",
            CAST(passengers AS INTEGER) AS "passengers",
            occupancy AS "occupancy",
            intensity AS "intensity",
            persistence AS "persistence",
            $occupancyWeight * occupancy
                + $intensityWeight * intensity
                + $persistenceWeight * persistence AS "score"
        FROM airports
        ORDER BY "score" DESC, "faaCode"
        `,
        {
            months: listValue(months),
            monthsInYear: months.length,
            intensityStartsAt,
            intensityExponent,
            saturatedMonthFrom,
            occupancyWeight: weights.occupancy,
            intensityWeight: weights.intensity,
            persistenceWeight: weights.persistence
        }
    );
    const airports = result.getRowObjectsJson();
    return airports as unknown as AirportSaturation[];
}
