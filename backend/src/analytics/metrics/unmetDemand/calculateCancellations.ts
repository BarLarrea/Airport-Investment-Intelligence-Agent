// Calculates how many of the flights that were planned to land at each airport were cancelled.
// The cancellations that the airlines reported as caused by the aviation system are counted
// separately. This cause covers air traffic control, heavy traffic and weather that is not
// extreme. Other cancellations, such as a technical problem, say nothing about the airport.

import { businessConfig } from "../../../config/businessConfig.js";
import { findCancellations } from "../../../database/metrics/unmetDemand/unmetDemandRepository.js";

export interface Cancellations {
    plannedArrivals: number;
    cancelled: number;
    cancelledPercent: number;
    cancelledByAirSystem: number;
    cancelledByAirSystemPercent: number;
}

export interface CancellationsResult {
    /** By FAA code. */
    airports: Map<string, Cancellations>;
    /** All the airports together. Null when there are no flights. */
    national: Cancellations | null;
}

export async function calculateCancellations(): Promise<CancellationsResult> {
    const { months } = businessConfig.unmetDemand;

    const rows = await findCancellations(months);

    const airports = new Map<string, Cancellations>();
    let allPlanned = 0;
    let allCancelled = 0;
    let allByAirSystem = 0;
    for (const row of rows) {
        airports.set(
            row.dest_faa_code,
            toCancellations(row.planned, row.cancelled, row.by_air_system)
        );
        allPlanned += row.planned;
        allCancelled += row.cancelled;
        allByAirSystem += row.by_air_system;
    }

    if (allPlanned === 0) {
        return { airports, national: null };
    }
    return {
        airports,
        national: toCancellations(allPlanned, allCancelled, allByAirSystem)
    };
}

function toCancellations(
    planned: number,
    cancelled: number,
    byAirSystem: number
): Cancellations {
    return {
        plannedArrivals: planned,
        cancelled,
        cancelledPercent: (100 * cancelled) / planned,
        cancelledByAirSystem: byAirSystem,
        cancelledByAirSystemPercent: (100 * byAirSystem) / planned
    };
}
