// Calculates the operational pressure of every airport, from `bts_flights`: how many
// minutes aircraft lose there. It has three measures, each one in its own file:
// 1. Excess taxi time: how much longer the taxi takes than when the way is nearly free.
// 2. NAS delay: arrival delay caused by the aviation system.
// 3. Peak hours comparison: the excess taxi time in the busiest hours and in the other
//    hours. Explanation only, not part of the score.
// The score combines taxi in, taxi out and NAS delay. The weights are in `businessConfig`.
// A high score does not show what caused the delay, or whether more gates or runways
// would solve it.

import { businessConfig } from "../../../../config/businessConfig.js";
import { getConnection } from "../../../../database/connection.js";
import { toPeriod, type Period } from "../../period.js";
import { calculateExcessTaxi, type ExcessTaxi } from "./calculateExcessTaxi.js";
import { calculateNasDelay, type NasDelay } from "./calculateNasDelay.js";
import {
    comparePeakHours,
    type PeakHoursComparison
} from "./comparePeakHours.js";

/** The points of each part of the score, from 0 to 100, before the weights. */
export interface ScoreParts {
    taxiIn: number;
    taxiOut: number;
    nasDelay: number;
}

/** The score of one airport, with the measures that explain it. */
export interface AirportOperationalPressure {
    faaCode: string;
    /** From 0 to 100, or null when one of the parts has no flights. */
    score: number | null;
    scoreParts: ScoreParts | null;
    excessTaxi: ExcessTaxi;
    nasDelay: NasDelay;
    peakHoursComparison: PeakHoursComparison;
}

export interface OperationalPressure {
    period: Period;
    airports: AirportOperationalPressure[];
}

/** Returns all the airports with flights in the on-time data, from the highest score to the lowest. */
export async function calculateOperationalPressure(): Promise<OperationalPressure> {
    const { months } = businessConfig.operationalPressure;

    const connection = getConnection();
    const excessTaxi = await calculateExcessTaxi(connection);
    const nasDelay = await calculateNasDelay(connection);
    const peakHoursComparison = await comparePeakHours(connection);

    // Every measure returns the same airports, so each code is found in all three.
    const faaCodes = [...excessTaxi.keys()];
    const airports = faaCodes.map((faaCode) => {
        const airportTaxi = excessTaxi.get(faaCode)!;
        const airportNasDelay = nasDelay.get(faaCode)!;
        const scoreParts = calculateScoreParts(airportTaxi, airportNasDelay);
        return {
            faaCode,
            score: scoreParts ? combineScore(scoreParts) : null,
            scoreParts,
            excessTaxi: airportTaxi,
            nasDelay: airportNasDelay,
            peakHoursComparison: peakHoursComparison.get(faaCode)!
        };
    });

    // Airports without a score are last. The same score is ordered by the airport code.
    airports.sort(
        (a, b) =>
            (b.score ?? -1) - (a.score ?? -1) ||
            (a.faaCode < b.faaCode ? -1 : 1)
    );

    return {
        period: toPeriod(months),
        airports
    };
}

/** Turns the lost minutes into points. Returns null when one of the parts has no flights. */
function calculateScoreParts(
    excessTaxi: ExcessTaxi,
    nasDelay: NasDelay
): ScoreParts | null {
    const { taxiIn, taxiOut } = excessTaxi;
    const nasMinutes = nasDelay.minutesPerArrival;
    if (taxiIn === null || taxiOut === null || nasMinutes === null) {
        return null;
    }
    return {
        taxiIn: toPoints(taxiIn.excessMinutes),
        taxiOut: toPoints(taxiOut.excessMinutes),
        nasDelay: toPoints(nasMinutes)
    };
}

/** 0 minutes are 0 points, and 15 minutes or more are 100 points. */
function toPoints(minutes: number): number {
    const { fullScoreMinutes } = businessConfig.operationalPressure;
    return Math.min(100, (minutes / fullScoreMinutes) * 100);
}

function combineScore(parts: ScoreParts): number {
    const { weights } = businessConfig.operationalPressure;
    return (
        weights.taxiIn * parts.taxiIn +
        weights.taxiOut * parts.taxiOut +
        weights.nasDelay * parts.nasDelay
    );
}
