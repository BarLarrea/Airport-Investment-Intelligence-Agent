// Finds how many of the flights out of the requested airports are short, medium and long.
// The division itself is calculated in `metrics/`.

import {
    calculateFlightDistances,
    type AirportFlightDistances,
    type DistanceLimits
} from "../metrics/flightDistance/calculateFlightDistances.js";
import type { Period } from "../metrics/period.js";
import { findAirports, type Airport } from "../repositories/airportRepository.js";
import { roundNumbers } from "./roundNumbers.js";

export interface FlightDistancesResult {
    period: Period;
    /** The limits that were used, so the answer can show them. */
    limits: DistanceLimits;
    /** In the order of the requested codes. */
    airports: (Airport & AirportFlightDistances)[];
    /** Requested codes that are not in the airport list, or had no departing flights. */
    codesWithoutData: string[];
}

export async function findFlightDistances(
    faaCodes: string[],
    limits: DistanceLimits
): Promise<FlightDistancesResult> {
    const airports = await findAirports();
    const distances = await calculateFlightDistances(limits);

    const foundAirports: (Airport & AirportFlightDistances)[] = [];
    const codesWithoutData: string[] = [];

    for (const faaCode of faaCodes) {
        const airport = airports.find((item) => item.faaCode === faaCode);
        const airportDistances = distances.airports.find((item) => item.faaCode === faaCode);
        if (airport === undefined || airportDistances === undefined) {
            codesWithoutData.push(faaCode);
            continue;
        }
        foundAirports.push({ ...airport, ...airportDistances });
    }

    return roundNumbers({
        period: distances.period,
        limits,
        airports: foundAirports,
        codesWithoutData
    });
}
