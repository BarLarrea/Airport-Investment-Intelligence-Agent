// Compares the NAS delay of an airport on the days when one of its runways was closed with
// its NAS delay on the other days of the 12 months. A difference does not prove that the
// closure caused it: the season and the weather also change between the two groups of days.

import { businessConfig } from "../../../config/businessConfig.js";
import { findClosureDays } from "../../../database/metrics/unmetDemand/unmetDemandRepository.js";

/** NAS delay in minutes for each arrival. Null when no flight landed on such days. */
export interface ClosureDaysComparison {
    minutesOnClosureDays: number | null;
    minutesOnOtherDays: number | null;
}

/** Compares the days of one airport. The dates of its closures come from `faa_runway_closures`. */
export async function compareClosureDays(faaCode: string): Promise<ClosureDaysComparison> {
    const { months } = businessConfig.operationalPressure;

    const row = await findClosureDays(months, faaCode);
    return {
        minutesOnClosureDays: row.closure_days,
        minutesOnOtherDays: row.other_days
    };
}
