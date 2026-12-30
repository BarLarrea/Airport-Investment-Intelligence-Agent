// Calculates how full the flights of every route are, from `bts_route_traffic`:
// 1. Sums the seats and passengers of all the carriers, for each route and month.
// 2. Calculates the occupancy of each month, and its intensity: 0 up to 80% occupancy,
//    then rising faster and faster up to 100.
// 3. Calculates three parts for the year: occupancy, intensity, and persistence
//    (the share of the 12 months with at least 85% occupancy).

import { listValue, type DuckDBConnection } from "@duckdb/node-api";
import { businessConfig } from "../../../../config/businessConfig.js";
import { routeSaturationSql } from "./routeSaturationSql.js";

/** One route: from an airport to a destination. The three parts are from 0 to 100. */
export interface RouteSaturation {
    originFaaCode: string;
    /** FAA code, or the BTS code for an airport abroad. */
    destCode: string;
    seats: number;
    passengers: number;
    occupancy: number;
    intensity: number;
    persistence: number;
    flights: number;
    /** Flights in the months when the route was nearly full. */
    nearlyFullFlights: number;
}

/** Returns all the routes with scheduled passenger flights, in the order of their codes. */
export async function calculateRouteSaturation(
    connection: DuckDBConnection
): Promise<RouteSaturation[]> {
    const { months, intensityStartsAt, intensityExponent, saturatedMonthFrom } =
        businessConfig.saturation;
    const { nearlyFullFrom } = businessConfig.unmetDemand;

    const result = await connection.runAndReadAll(
        routeSaturationSql,
        {
            months: listValue(months),
            monthsInYear: months.length,
            intensityStartsAt,
            intensityExponent,
            saturatedMonthFrom,
            nearlyFullFrom
        }
    );
    const routes = result.getRowObjectsJson();
    return routes as unknown as RouteSaturation[];
}
