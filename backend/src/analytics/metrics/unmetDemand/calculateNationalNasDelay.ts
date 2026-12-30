// Calculates the average NAS delay of all the arrivals in the country, so that the delay of
// one airport can be compared with it.

import { getConnection } from "../../../database/connection.js";
import { calculateNasDelay } from "../airportOverallScore/operationalPressure/calculateNasDelay.js";

/** Returns minutes for each arrival, or null when there are no arrivals. */
export async function calculateNationalNasDelay(): Promise<number | null> {
    const connection = getConnection();
    const airports = await calculateNasDelay(connection);

    let totalMinutes = 0;
    let arrivals = 0;
    for (const airport of airports.values()) {
        totalMinutes += airport.totalMinutes;
        arrivals += airport.arrivals;
    }

    if (arrivals === 0) {
        return null;
    }
    return totalMinutes / arrivals;
}
