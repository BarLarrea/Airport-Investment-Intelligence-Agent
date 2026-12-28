// Calculates how many minutes aircraft lose at every airport, from `bts_flights`, with
// three measures. Each one is in its own file:
// 1. Excess taxi time: how much longer the taxi takes than when the way is nearly free.
// 2. NAS delay: arrival delay caused by the aviation system.
// 3. Peak hours comparison: the excess taxi time in the busiest hours and in the other
//    hours. Explanation only.
// The results do not show what caused the delay, or whether more gates or runways would
// solve it. There is no combined score yet.

import type { DuckDBConnection } from "@duckdb/node-api";
import { businessConfig } from "../../config/businessConfig.js";
import { calculateExcessTaxi, type ExcessTaxi } from "./calculateExcessTaxi.js";
import { calculateNasDelay, type NasDelay } from "./calculateNasDelay.js";
import { comparePeakHours, type PeakHoursComparison } from "./comparePeakHours.js";

/** The three measures of one airport, with the numbers that explain them. */
export interface AirportOperationalPressure {
    faaCode: string;
    excessTaxi: ExcessTaxi;
    nasDelay: NasDelay;
    peakHoursComparison: PeakHoursComparison;
}

export interface OperationalPressure {
    period: { from: string; to: string };
    airports: AirportOperationalPressure[];
}

/** Returns all the airports with flights in the on-time data, in the order of their codes. */
export async function calculateOperationalPressure(
    connection: DuckDBConnection
): Promise<OperationalPressure> {
    const { months } = businessConfig.operationalPressure;

    const excessTaxi = await calculateExcessTaxi(connection);
    const nasDelay = await calculateNasDelay(connection);
    const peakHoursComparison = await comparePeakHours(connection);

    // Every measure returns the same airports, so each code is found in all three.
    const faaCodes = [...excessTaxi.keys()];
    const airports = faaCodes.map((faaCode) => ({
        faaCode,
        excessTaxi: excessTaxi.get(faaCode)!,
        nasDelay: nasDelay.get(faaCode)!,
        peakHoursComparison: peakHoursComparison.get(faaCode)!
    }));

    return {
        period: { from: months[0]!, to: months[months.length - 1]! },
        airports
    };
}
