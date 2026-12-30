// Calculates how many of the flights that leave an airport were on nearly full routes.
// There is no data on how full a single flight was. The smallest unit is one route in one
// month, so all the flights of a nearly full route in that month are counted. The occupancy
// comes from the saturation, which already calculates it for each route and month.

import { getConnection } from "../../../database/connection.js";
import { calculateRouteSaturation } from "../airportOverallScore/saturation/calculateRouteSaturation.js";

export interface NearlyFullFlights {
    flights: number;
    nearlyFullFlights: number;
    nearlyFullPercent: number;
}

export interface NearlyFullFlightsResult {
    /** By FAA code. */
    airports: Map<string, NearlyFullFlights>;
    /** All the airports together. Null when there are no flights. */
    nationalPercent: number | null;
}

export async function calculateNearlyFullFlights(): Promise<NearlyFullFlightsResult> {
    const connection = getConnection();
    const routes = await calculateRouteSaturation(connection);
    const routesByAirport = Map.groupBy(routes, (route) => route.originFaaCode);

    const airports = new Map<string, NearlyFullFlights>();
    let allFlights = 0;
    let allNearlyFull = 0;

    for (const [faaCode, airportRoutes] of routesByAirport) {
        let flights = 0;
        let nearlyFullFlights = 0;
        for (const route of airportRoutes) {
            flights += route.flights;
            nearlyFullFlights += route.nearlyFullFlights;
        }
        allFlights += flights;
        allNearlyFull += nearlyFullFlights;

        // An airport can have seats in the data and no flights that took off.
        if (flights > 0) {
            const nearlyFullPercent = (100 * nearlyFullFlights) / flights;
            airports.set(faaCode, { flights, nearlyFullFlights, nearlyFullPercent });
        }
    }

    if (allFlights === 0) {
        return { airports, nationalPercent: null };
    }
    return { airports, nationalPercent: (100 * allNearlyFull) / allFlights };
}
