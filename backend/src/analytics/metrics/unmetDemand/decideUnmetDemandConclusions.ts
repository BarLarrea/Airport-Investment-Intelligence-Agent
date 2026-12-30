// Decides what the numbers about unmet demand mean, so the model does not have to.
// The same numbers always give the same conclusions. The model only puts them into words.

import type { ClosureDaysComparison } from "./compareClosureDays.js";

/** The three numbers that are compared. An airport and the whole country have the same ones. */
export interface SignNumbers {
    cancelledByAirSystemPercent: number | null;
    nasDelayMinutesPerArrival: number | null;
    nearlyFullPercent: number | null;
}

/** Compared with the average of the whole country. */
export type SignLevel = "above" | "notAbove" | "unknown";

/** The delays on the days when a runway was closed, compared with the other days. */
export type ClosureDaysLevel = "longer" | "notLonger" | "unknown";

export interface UnmetDemandConclusions {
    cancellations: SignLevel;
    airTrafficDelays: SignLevel;
    nearlyFullFlights: SignLevel;
    /** Does not prove that the closure caused a difference. The season and the weather also change. */
    delaysOnClosureDays: ClosureDaysLevel;
    /** The days without a closure, compared with the average of the whole country. */
    delaysOnOtherDays: SignLevel;
}

/** The closure days are null when the airport has no closure in our list. */
export function decideUnmetDemandConclusions(
    airport: SignNumbers,
    national: SignNumbers,
    closureDays: ClosureDaysComparison | null
): UnmetDemandConclusions {
    const cancellations = compareWithAverage(
        airport.cancelledByAirSystemPercent,
        national.cancelledByAirSystemPercent
    );
    const airTrafficDelays = compareWithAverage(
        airport.nasDelayMinutesPerArrival,
        national.nasDelayMinutesPerArrival
    );
    const nearlyFullFlights = compareWithAverage(
        airport.nearlyFullPercent,
        national.nearlyFullPercent
    );

    const delaysOnClosureDays = compareClosureWithOtherDays(closureDays);
    const delaysOnOtherDays = compareWithAverage(
        closureDays?.minutesOnOtherDays ?? null,
        national.nasDelayMinutesPerArrival
    );

    return {
        cancellations,
        airTrafficDelays,
        nearlyFullFlights,
        delaysOnClosureDays,
        delaysOnOtherDays
    };
}

function compareWithAverage(value: number | null, average: number | null): SignLevel {
    if (value === null || average === null) {
        return "unknown";
    }
    if (value > average) {
        return "above";
    }
    return "notAbove";
}

function compareClosureWithOtherDays(days: ClosureDaysComparison | null): ClosureDaysLevel {
    if (days === null) {
        return "unknown";
    }

    const { minutesOnClosureDays, minutesOnOtherDays } = days;
    if (minutesOnClosureDays === null || minutesOnOtherDays === null) {
        return "unknown";
    }
    if (minutesOnClosureDays > minutesOnOtherDays) {
        return "longer";
    }
    return "notLonger";
}
