// Calculates the NAS delay of every airport: minutes of arrival delay caused by the
// aviation system, such as heavy traffic and air traffic control, for each flight that
// landed there. NAS is the National Airspace System.
// It is counted where the flight landed: when an airport is overloaded, the flights on
// their way to it are held back, often before they take off.

import { listValue, type DuckDBConnection } from "@duckdb/node-api";
import { businessConfig } from "../../../../config/businessConfig.js";
import { nasDelaySql } from "./nasDelaySql.js";

export interface NasDelay {
    /** Null when no flight landed at the airport. */
    minutesPerArrival: number | null;
    totalMinutes: number;
    arrivals: number;
    arrivalsWithReportedCause: number;
    lateArrivalsWithoutCause: number;
}

/** Returns the NAS delay of every airport, by its FAA code. */
export async function calculateNasDelay(
    connection: DuckDBConnection
): Promise<Map<string, NasDelay>> {
    const { months, delayCauseFrom } = businessConfig.operationalPressure;

    const result = await connection.runAndReadAll(
        nasDelaySql,
        { months: listValue(months), delayCauseFrom }
    );

    const airports = new Map<string, NasDelay>();
    for (const row of result.getRowObjectsJson() as any[]) {
        airports.set(row.faa_code, {
            minutesPerArrival: row.minutes_per_arrival,
            totalMinutes: row.total_minutes,
            arrivals: row.arrivals,
            arrivalsWithReportedCause: row.with_cause,
            lateArrivalsWithoutCause: row.late_without_cause
        });
    }
    return airports;
}
