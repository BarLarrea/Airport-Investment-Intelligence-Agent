// Decides what the numbers about unmet demand mean, so the model does not have to.
// The same numbers always give the same conclusions. The model only puts them into words.

import type { ClosureDaysComparison } from "../metrics/unmetDemand/compareClosureDays.js";
import type { NationalAverages, UnmetDemandSigns } from "./findUnmetDemand.js";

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

export function decideUnmetDemandConclusions(
    airport: UnmetDemandSigns,
    national: NationalAverages
): UnmetDemandConclusions {
    const cancellations = compareWithAverage(
        airport.cancellations?.cancelledByAirSystemPercent ?? null,
        national.cancelledByAirSystemPercent
    );
    const airTrafficDelays = compareWithAverage(
        airport.operationalPressure?.nasDelayMinutesPerArrival ?? null,
        national.nasDelayMinutesPerArrival
    );
    const nearlyFullFlights = compareWithAverage(
        airport.nearlyFullFlights?.nearlyFullPercent ?? null,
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

    const closureEffect = decideClosureEffect(
        airport.nasDelayOnClosureDays,
        national.nasDelayMinutesPerArrival
    );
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
