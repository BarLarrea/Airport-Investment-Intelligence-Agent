// Calculates the excess taxi time of every airport: how many minutes longer the taxi
// takes than when the way is nearly free. Taxi out (gate to takeoff) and taxi in
// (landing to gate) are measured separately, and each is half of the result.

import { listValue, type DuckDBConnection } from "@duckdb/node-api";
import { businessConfig } from "../../../../config/businessConfig.js";
import { excessTaxiSql } from "./excessTaxiSql.js";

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
export async function calculateExcessTaxi(
    connection: DuckDBConnection
): Promise<Map<string, ExcessTaxi>> {
    const { months, baselinePercentile } = businessConfig.operationalPressure;

    const result = await connection.runAndReadAll(
        excessTaxiSql,
        { months: listValue(months), baselinePercentile }
    );

    const airports = new Map<string, ExcessTaxi>();
    for (const row of result.getRowObjectsJson() as any[]) {
        const taxiIn = {
            baselineMinutes: row.in_baseline,
            excessMinutes: row.in_excess,
            flights: row.in_movements
        };
        const taxiOut = {
            baselineMinutes: row.out_baseline,
            excessMinutes: row.out_excess,
            flights: row.out_movements
        };
        airports.set(row.faa_code, {
            taxiIn: taxiIn.flights > 0 ? taxiIn : null,
            taxiOut: taxiOut.flights > 0 ? taxiOut : null,
            averageExcessMinutes: row.excess
        });
    }
    return airports;
}
