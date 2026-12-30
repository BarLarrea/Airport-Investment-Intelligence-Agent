// Reads the saved passenger growth from the table `airport_passenger_growth`.

import type { AirportGrowth } from "../../../../analytics/metrics/airportOverallScore/passengerGrowth/calculatePassengerGrowth.js";
import type { Period } from "../../../../analytics/metrics/period.js";
import { readRows } from "./readRows.js";

export interface SavedPassengerGrowth extends AirportGrowth {
    latestPeriod: Period;
    previousPeriod: Period;
}

/**
 * Returns the same airports as `calculatePassengerGrowth`, in the same order, with the period added.
 * With FAA codes, returns only these airports. Without codes, returns all of them.
 */
export async function readAirportPassengerGrowth(
    faaCodes?: string[]
): Promise<SavedPassengerGrowth[]> {
    // Ordered by the growth itself, because many small airports share the highest score.
    const rows = await readRows(
        "airport_passenger_growth",
        "passengers_growth_percent",
        faaCodes
    );
    return rows.map((row) => ({
        faaCode: row.faa_code,
        latestPeriod: {
            from: row.latest_period_from,
            to: row.latest_period_to
        },
        previousPeriod: {
            from: row.previous_period_from,
            to: row.previous_period_to
        },
        score: row.score,
        passengers: {
            previousYear: row.previous_passengers,
            latestYear: row.latest_passengers,
            growthPercent: row.passengers_growth_percent
        },
        seats: {
            previousYear: row.previous_seats,
            latestYear: row.latest_seats,
            growthPercent: row.seats_growth_percent
        },
        flights: {
            previousYear: row.previous_flights,
            latestYear: row.latest_flights,
            growthPercent: row.flights_growth_percent
        }
    }));
}
