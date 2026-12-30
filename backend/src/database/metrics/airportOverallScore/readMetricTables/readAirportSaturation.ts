// Reads the saved saturation scores from the table `airport_saturation`.

import type { AirportSaturation } from "../../../../analytics/metrics/airportOverallScore/saturation/calculateSaturation.js";
import type { Period } from "../../../../analytics/metrics/period.js";
import { readRows } from "./readRows.js";

export interface SavedSaturation extends AirportSaturation {
    period: Period;
}

/**
 * Returns the same airports as `calculateSaturation`, in the same order, with the period added.
 * With FAA codes, returns only these airports. Without codes, returns all of them.
 */
export async function readAirportSaturation(
    faaCodes?: string[]
): Promise<SavedSaturation[]> {
    const rows = await readRows("airport_saturation", "score", faaCodes);
    return rows.map((row) => ({
        faaCode: row.faa_code,
        period: { from: row.period_from, to: row.period_to },
        routeCount: row.route_count,
        seats: row.seats,
        passengers: row.passengers,
        occupancy: row.occupancy,
        intensity: row.intensity,
        persistence: row.persistence,
        score: row.score
    }));
}
