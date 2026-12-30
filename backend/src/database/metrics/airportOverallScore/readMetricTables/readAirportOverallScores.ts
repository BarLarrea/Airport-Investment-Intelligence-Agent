// Reads the saved overall scores from the table `airport_overall_scores`.

import type { AirportOverallScore } from "../../../../analytics/metrics/airportOverallScore/calculateOverallScore.js";
import type { Period } from "../../../../analytics/metrics/period.js";
import { readRows } from "./readRows.js";

export interface SavedOverallScore extends AirportOverallScore {
    period: Period;
}

/**
 * Returns the same airports as `calculateOverallScore`, in the same order, with the period added.
 * With FAA codes, returns only these airports. Without codes, returns all of them.
 */
export async function readAirportOverallScores(
    faaCodes?: string[]
): Promise<SavedOverallScore[]> {
    const rows = await readRows("airport_overall_scores", "score", faaCodes);
    return rows.map((row) => ({
        faaCode: row.faa_code,
        period: { from: row.period_from, to: row.period_to },
        score: row.score,
        scoreParts: {
            saturation: row.saturation_score,
            operationalPressure: row.operational_pressure_score,
            passengerGrowth: row.passenger_growth_score
        },
        missingData: row.missing_data,
        passengers: row.passengers
    }));
}
