// Calculates the saturation score of every airport, from the routes that leave it:
// 1. Averages the three parts of its routes (occupancy, intensity and persistence),
//    weighted by their seats in the year, so a tiny route with full flights has
//    little effect.
// 2. Combines the three parts into one score. The weights are in `businessConfig`.
// A high score means that the seats on offer are nearly full. It does not prove that
// more people want to fly, or that the airport needs to expand.

import { businessConfig } from "../../../../config/businessConfig.js";
import { getConnection } from "../../../../database/connection.js";
import { calculateRouteSaturation, type RouteSaturation } from "./calculateRouteSaturation.js";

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
export async function calculateSaturation(): Promise<AirportSaturation[]> {
    const connection = getConnection();
    const routes = await calculateRouteSaturation(connection);
    const routesByAirport = Map.groupBy(routes, (route) => route.originFaaCode);

    const airports: AirportSaturation[] = [];
    for (const [faaCode, airportRoutes] of routesByAirport) {
        const airport = scoreAirport(faaCode, airportRoutes);
        airports.push(airport);
    }

    // Airports with the same score are ordered by their code.
    airports.sort((a, b) => b.score - a.score || (a.faaCode < b.faaCode ? -1 : 1));
    return airports;
}

/** Combines the routes of one airport into its three parts and its score. */
function scoreAirport(faaCode: string, routes: RouteSaturation[]): AirportSaturation {
    const { weights } = businessConfig.saturation;

    let seats = 0;
    let passengers = 0;
    let occupancySum = 0;
    let intensitySum = 0;
    let persistenceSum = 0;
    for (const route of routes) {
        seats += route.seats;
        passengers += route.passengers;
        occupancySum += route.occupancy * route.seats;
        intensitySum += route.intensity * route.seats;
        persistenceSum += route.persistence * route.seats;
    }

    const occupancy = occupancySum / seats;
    const intensity = intensitySum / seats;
    const persistence = persistenceSum / seats;
    const score =
        weights.occupancy * occupancy +
        weights.intensity * intensity +
        weights.persistence * persistence;

    return {
        faaCode,
        routeCount: routes.length,
        seats,
        passengers,
        occupancy,
        intensity,
        persistence,
        score
    };
}
