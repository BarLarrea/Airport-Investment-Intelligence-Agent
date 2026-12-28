// Compares the excess taxi time of every airport in its four busiest hours of the day
// with the other hours. It only explains when the pressure rises, and is not part of a
// score, because the same flights are already counted in the yearly excess taxi time.

import { listValue, type DuckDBConnection } from "@duckdb/node-api";
import { businessConfig } from "../../config/businessConfig.js";
import { peakHoursSql } from "./peakHoursSql.js";

/** Excess taxi time in one group of hours. Null when a direction has no flights. */
export interface TaxiHours {
    taxiInExcessMinutes: number | null;
    taxiOutExcessMinutes: number | null;
    taxiInMovements: number;
    taxiOutMovements: number;
    /** Average of the two directions, or null when one is missing. */
    excessMinutes: number | null;
}

export interface PeakHoursComparison {
    /** The busiest hours, from the earliest. Hour 8 is 08:00 to 08:59 local time. */
    peakHours: { hour: number; scheduledFlights: number }[];
    peak: TaxiHours;
    offPeak: TaxiHours;
    extraMinutes: number | null;
    percentChange: number | null;
}

/** Returns the busiest hours of every airport and their excess taxi time, by its FAA code. */
export async function comparePeakHours(
    connection: DuckDBConnection
): Promise<Map<string, PeakHoursComparison>> {
    const { months, baselinePercentile, peakHourCount } = businessConfig.operationalPressure;

    const result = await connection.runAndReadAll(
        peakHoursSql,
        { months: listValue(months), baselinePercentile, peakHourCount }
    );

    const airports = new Map<string, PeakHoursComparison>();
    for (const row of result.getRowObjectsJson() as any[]) {
        airports.set(row.faa_code, {
            peakHours: row.peak_hours,
            peak: {
                taxiInExcessMinutes: row.peak_in_excess,
                taxiOutExcessMinutes: row.peak_out_excess,
                taxiInMovements: row.peak_in_movements,
                taxiOutMovements: row.peak_out_movements,
                excessMinutes: row.peak_excess
            },
            offPeak: {
                taxiInExcessMinutes: row.other_in_excess,
                taxiOutExcessMinutes: row.other_out_excess,
                taxiInMovements: row.other_in_movements,
                taxiOutMovements: row.other_out_movements,
                excessMinutes: row.other_excess
            },
            extraMinutes: row.extra_minutes,
            percentChange: row.percent_change
        });
    }
    return airports;
}
