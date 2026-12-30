// Calculates the excess taxi time of every airport: how many minutes longer the taxi
// takes than when the way is nearly free. Taxi out (gate to takeoff) and taxi in
// (landing to gate) are measured separately, and each is half of the result.

import { businessConfig } from "../../../../config/businessConfig.js";
import { findExcessTaxi } from "../../../../database/metrics/airportOverallScore/readCleanData/readCleanDataRepository.js";

/** Taxi time in one direction. */
export interface TaxiDirection {
    baselineMinutes: number;
    excessMinutes: number;
    flights: number;
}

export interface ExcessTaxi {
    /** Null when the airport has no flights in this direction. */
    taxiIn: TaxiDirection | null;
    taxiOut: TaxiDirection | null;
    /** Average of the two directions, or null when one is missing. */
    averageExcessMinutes: number | null;
}

/** Returns the excess taxi time of every airport, by its FAA code. */
export async function calculateExcessTaxi(): Promise<Map<string, ExcessTaxi>> {
    const { months, baselinePercentile } = businessConfig.operationalPressure;

    const rows = await findExcessTaxi(months, baselinePercentile);

    const airports = new Map<string, ExcessTaxi>();
    for (const row of rows) {
        const taxiIn = toTaxiDirection(
            row.in_baseline,
            row.in_excess,
            row.in_movements
        );
        const taxiOut = toTaxiDirection(
            row.out_baseline,
            row.out_excess,
            row.out_movements
        );
        airports.set(row.faa_code, {
            taxiIn,
            taxiOut,
            averageExcessMinutes: row.excess
        });
    }
    return airports;
}

/** Returns null when the airport has no flights in this direction. */
function toTaxiDirection(
    baselineMinutes: number | null,
    excessMinutes: number | null,
    flights: number
): TaxiDirection | null {
    if (baselineMinutes === null || excessMinutes === null) {
        return null;
    }
    return { baselineMinutes, excessMinutes, flights };
}
