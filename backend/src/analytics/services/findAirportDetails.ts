// Collects everything we know about the requested airports, for comparing them or for
// explaining one of them. All the numbers come from the calculations in `metrics/`.

import {
    calculateOperationalPressure,
    type AirportOperationalPressure
} from "../metrics/airportOverallScore/operationalPressure/calculateOperationalPressure.js";
import {
    calculatePassengerGrowth,
    type AirportGrowth
} from "../metrics/airportOverallScore/passengerGrowth/calculatePassengerGrowth.js";
import {
    calculateSaturation,
    type AirportSaturation
} from "../metrics/airportOverallScore/saturation/calculateSaturation.js";
import type { Period } from "../metrics/period.js";
import {
    findAirports,
    type Airport
} from "../../database/airportRepository.js";
import {
    findExpansionCandidates,
    type ExpansionCandidate
} from "./findExpansionCandidates.js";
import { roundNumbers } from "./roundNumbers.js";

/** The fields of ExpansionCandidate are missing when the airport is too small for the ranking. */
export type AirportDetails = Airport &
    Partial<ExpansionCandidate> & {
        /** Null when the airport has no on-time flights. */
        operationalPressure: AirportOperationalPressure | null;
        passengerGrowth: AirportGrowth | null;
        saturation: AirportSaturation;
    };

export interface AirportDetailsResult {
    period: Period;
    /** In the order of the requested codes. */
    airports: AirportDetails[];
    /** Requested codes that are not in the airport list, or had no scheduled passenger flights. */
    codesWithoutData: string[];
}

export async function findAirportDetails(
    faaCodes: string[]
): Promise<AirportDetailsResult> {
    // The whole ranking, because the requested airports can be anywhere in it.
    const ranking = await findExpansionCandidates({ limit: Infinity });
    const largeAirports = [...ranking.candidates, ...ranking.unrankedAirports];

    const airports = await findAirports();
    const pressure = await calculateOperationalPressure();
    const growth = await calculatePassengerGrowth();
    const saturation = await calculateSaturation();

    const details: AirportDetails[] = [];
    const codesWithoutData: string[] = [];

    for (const faaCode of faaCodes) {
        const airport = airports.find((item) => item.faaCode === faaCode);
        const airportSaturation = saturation.find(
            (item) => item.faaCode === faaCode
        );
        if (airport === undefined || airportSaturation === undefined) {
            codesWithoutData.push(faaCode);
            continue;
        }

        const candidate = largeAirports.find(
            (item) => item.faaCode === faaCode
        );
        const airportPressure = pressure.airports.find(
            (item) => item.faaCode === faaCode
        );
        const airportGrowth = growth.airports.find(
            (item) => item.faaCode === faaCode
        );

        details.push({
            ...airport,
            ...candidate,
            operationalPressure: airportPressure ?? null,
            passengerGrowth: airportGrowth ?? null,
            saturation: airportSaturation
        });
    }

    return roundNumbers({
        period: ranking.period,
        airports: details,
        codesWithoutData
    });
}
