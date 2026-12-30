// Reads the clean table `bts_flights`, for the signs of unmet demand: the cancellations, and
// the delay on the days when a runway was closed. The months come from the metrics that call it.
// The names of the fields are the names of the columns in the queries.

import { listValue } from "@duckdb/node-api";
import { getConnection } from "../../connection.js";
import { cancellationsSql } from "./cancellationsSql.js";
import { closureDaysSql } from "./closureDaysSql.js";

/** The flights that were planned to land at one airport. */
export interface CancellationsRow {
    dest_faa_code: string;
    planned: number;
    cancelled: number;
    by_air_system: number;
}

/** NAS delay for each arrival. Null when no flight landed on such days. */
export interface ClosureDaysRow {
    closure_days: number | null;
    other_days: number | null;
}

export async function findCancellations(months: string[]): Promise<CancellationsRow[]> {
    const connection = getConnection();
    const result = await connection.runAndReadAll(cancellationsSql, {
        months: listValue(months)
    });
    const rows = result.getRowObjectsJson();
    return rows as unknown as CancellationsRow[];
}

/** The dates of the closures come from `faa_runway_closures`. */
export async function findClosureDays(
    months: string[],
    faaCode: string
): Promise<ClosureDaysRow> {
    const connection = getConnection();
    const result = await connection.runAndReadAll(closureDaysSql, {
        months: listValue(months),
        faaCode
    });
    // The query always returns one row, also when the airport has no flights.
    const [row] = result.getRowObjectsJson();
    return row as unknown as ClosureDaysRow;
}
