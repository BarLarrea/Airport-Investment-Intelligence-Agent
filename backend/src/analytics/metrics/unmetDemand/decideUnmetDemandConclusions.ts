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

/**
 * What the runway closure did to the delays:
 * - added: they were longer on the closure days, and not above the average on the other days.
 * - partial: they were longer on the closure days, but above the average on the other days too.
 * - none: they were not longer on the closure days.
 * - unknown: there is nothing to compare.
 */
export type ClosureEffect = "added" | "partial" | "none" | "unknown";

export interface UnmetDemandConclusions {
    cancellations: SignLevel;
    airTrafficDelays: SignLevel;
    nearlyFullFlights: SignLevel;
    clearestSign: "cancellations" | "airTrafficDelays" | "nearlyFullFlights" | "none";
    closureEffect: ClosureEffect;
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

    // From the strongest sign to the weakest. A cancelled flight did not happen at all, and a
    // late flight did happen. Nearly full routes show only that some flights were probably full.
    let clearestSign: UnmetDemandConclusions["clearestSign"] = "none";
    if (cancellations === "above") {
        clearestSign = "cancellations";
    } else if (airTrafficDelays === "above") {
        clearestSign = "airTrafficDelays";
    } else if (nearlyFullFlights === "above") {
        clearestSign = "nearlyFullFlights";
    }

    const closureEffect = decideClosureEffect(closureDays, national.nasDelayMinutesPerArrival);
    return { cancellations, airTrafficDelays, nearlyFullFlights, clearestSign, closureEffect };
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

/** Compares the closure days with the other days, and then the other days with the whole country. */
function decideClosureEffect(
    days: ClosureDaysComparison | null,
    nationalMinutes: number | null
): ClosureEffect {
    if (days === null) {
        return "unknown";
    }

    const { minutesOnClosureDays, minutesOnOtherDays } = days;
    if (minutesOnClosureDays === null || minutesOnOtherDays === null) {
        return "unknown";
    }
    if (minutesOnClosureDays <= minutesOnOtherDays) {
        return "none";
    }
    // The delays were high also without the closure, so it is not the whole reason.
    if (compareWithAverage(minutesOnOtherDays, nationalMinutes) === "above") {
        return "partial";
    }
    return "added";
}
