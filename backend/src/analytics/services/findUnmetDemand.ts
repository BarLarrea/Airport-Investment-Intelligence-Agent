// Collects the signs of demand for flights that an airport did not meet. No source measures
// this demand, so the signs are kept apart, and there is no score that combines them:
// 1. Flights that did not happen: the cancellations.
// 2. Flights that happened late: the operational pressure, with the runway closures that can
//    explain a part of it.
// 3. Passengers: how many flights were on nearly full routes.
// Each number comes with the average of the whole country, and with a percentile among the
// ranked airports, to show if it is high or low.

import { calculatePercentile } from "../metrics/calculatePercentile.js";
import type { Period } from "../metrics/period.js";
import {
    calculateCancellations,
    type Cancellations
} from "../metrics/unmetDemand/calculateCancellations.js";
import { calculateNationalNasDelay } from "../metrics/unmetDemand/calculateNationalNasDelay.js";
import {
    calculateNearlyFullFlights,
    type NearlyFullFlights
} from "../metrics/unmetDemand/calculateNearlyFullFlights.js";
import {
    compareClosureDays,
    type ClosureDaysComparison
} from "../metrics/unmetDemand/compareClosureDays.js";
import {
    decideUnmetDemandConclusions,
    type UnmetDemandConclusions
} from "../metrics/unmetDemand/decideUnmetDemandConclusions.js";
import {
    findRunwayClosures,
    type RunwayClosure
} from "../../database/metrics/unmetDemand/runwayClosureRepository.js";
import { findAirportDetails } from "./findAirportDetails.js";
import { findExpansionCandidates } from "./findExpansionCandidates.js";
import { roundNumbers } from "./roundNumbers.js";

export interface LateFlights {
    score: number | null;
    averageExcessTaxiMinutes: number | null;
    nasDelayMinutesPerArrival: number | null;
}

/** The percent of the ranked airports with a lower number. Null when the number is missing. */
export interface SignPercentiles {
    cancelledByAirSystem: number | null;
    operationalPressure: number | null;
    nearlyFullFlights: number | null;
}

export interface UnmetDemandSigns {
    faaCode: string;
    name: string;
    /** Null when the airport is too small for the ranking. */
    percentiles: SignPercentiles | null;
    /** Null when the airport has no on-time flights. */
    cancellations: Cancellations | null;
    /** Null when the airport has no on-time flights. */
    operationalPressure: LateFlights | null;
    nearlyFullFlights: NearlyFullFlights | null;
    /** Only closures in our list, so an empty list does not mean that there were none. */
    runwayClosures: RunwayClosure[];
    /** Null when the airport has no closure in our list. */
    nasDelayOnClosureDays: ClosureDaysComparison | null;
}

/** The numbers of one airport, and what they mean. */
export interface UnmetDemandAirport extends UnmetDemandSigns {
    conclusions: UnmetDemandConclusions;
}

export interface NationalAverages {
    cancelledPercent: number | null;
    cancelledByAirSystemPercent: number | null;
    nasDelayMinutesPerArrival: number | null;
    nearlyFullPercent: number | null;
}

export interface UnmetDemandResult {
    period: Period;
    /** In the order of the requested codes. */
    airports: UnmetDemandAirport[];
    nationalAverages: NationalAverages;
    codesWithoutData: string[];
}

export async function findUnmetDemand(
    faaCodes: string[]
): Promise<UnmetDemandResult> {
    const details = await findAirportDetails(faaCodes);
    const cancellations = await calculateCancellations();
    const nearlyFull = await calculateNearlyFullFlights();
    const nationalNasDelay = await calculateNationalNasDelay();

    // The numbers of all the ranked airports, which the requested airports are compared with.
    const ranking = await findExpansionCandidates({ limit: Infinity });
    const rankedCancellations = ranking.candidates.map(
        ({ faaCode }) => cancellations.airports.get(faaCode)?.cancelledByAirSystemPercent ?? null
    );
    const rankedNearlyFull = ranking.candidates.map(
        ({ faaCode }) => nearlyFull.airports.get(faaCode)?.nearlyFullPercent ?? null
    );

    const allSigns: UnmetDemandSigns[] = [];
    for (const airport of details.airports) {
        const { faaCode, name, operationalPressure } = airport;
        const airportCancellations = cancellations.airports.get(faaCode) ?? null;
        const airportNearlyFull = nearlyFull.airports.get(faaCode) ?? null;

        let percentiles: SignPercentiles | null = null;
        if (airport.percentiles !== undefined) {
            percentiles = {
                cancelledByAirSystem: calculatePercentile(
                    airportCancellations?.cancelledByAirSystemPercent ?? null,
                    rankedCancellations
                ),
                operationalPressure: airport.percentiles.operationalPressure,
                nearlyFullFlights: calculatePercentile(
                    airportNearlyFull?.nearlyFullPercent ?? null,
                    rankedNearlyFull
                )
            };
        }

        let lateFlights: LateFlights | null = null;
        if (operationalPressure !== null) {
            lateFlights = {
                score: operationalPressure.score,
                averageExcessTaxiMinutes:
                    operationalPressure.excessTaxi.averageExcessMinutes,
                nasDelayMinutesPerArrival:
                    operationalPressure.nasDelay.minutesPerArrival
            };
        }

        const runwayClosures = await findRunwayClosures(faaCode);
        let closureDays: ClosureDaysComparison | null = null;
        if (runwayClosures.length > 0) {
            closureDays = await compareClosureDays(faaCode);
        }

        allSigns.push({
            faaCode,
            name,
            percentiles,
            cancellations: airportCancellations,
            operationalPressure: lateFlights,
            nearlyFullFlights: airportNearlyFull,
            runwayClosures,
            nasDelayOnClosureDays: closureDays
        });
    }

    const nationalAverages = roundNumbers<NationalAverages>({
        cancelledPercent: cancellations.national?.cancelledPercent ?? null,
        cancelledByAirSystemPercent:
            cancellations.national?.cancelledByAirSystemPercent ?? null,
        nasDelayMinutesPerArrival: nationalNasDelay,
        nearlyFullPercent: nearlyFull.nationalPercent
    });

    const airports: UnmetDemandAirport[] = [];
    for (const signs of roundNumbers(allSigns)) {
        const signNumbers = {
            cancelledByAirSystemPercent: signs.cancellations?.cancelledByAirSystemPercent ?? null,
            nasDelayMinutesPerArrival: signs.operationalPressure?.nasDelayMinutesPerArrival ?? null,
            nearlyFullPercent: signs.nearlyFullFlights?.nearlyFullPercent ?? null
        };
        const conclusions = decideUnmetDemandConclusions(
            signNumbers,
            nationalAverages,
            signs.nasDelayOnClosureDays
        );
        airports.push({ ...signs, conclusions });
    }

    return {
        period: details.period,
        airports,
        nationalAverages,
        codesWithoutData: details.codesWithoutData
    };
}
