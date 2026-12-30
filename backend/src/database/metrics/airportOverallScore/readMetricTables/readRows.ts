import { LIST, listValue, VARCHAR } from "@duckdb/node-api";
import { getConnection } from "../../../connection.js";

/** One row of a table, by the names of its columns. */
export type Row = Record<string, any>;

/**
 * Reads one of the metric tables, from the highest value of `orderColumn` to the lowest.
 * Airports without a value are last. With FAA codes, reads only the airports that are in the
 * table. Without codes, reads all of them.
 */
export async function readRows(
    tableName: string,
    orderColumn: string,
    faaCodes: string[] | undefined
): Promise<Row[]> {
    const connection = getConnection();
    const order = `ORDER BY ${orderColumn} DESC NULLS LAST, faa_code`;

    if (faaCodes === undefined) {
        const allRows = await connection.runAndReadAll(
            `SELECT * FROM ${tableName} ${order}`
        );
        return allRows.getRowObjectsJson();
    }

    const requestedRows = await connection.runAndReadAll(
        `SELECT * FROM ${tableName} WHERE list_contains($faaCodes, faa_code) ${order}`,
        { faaCodes: listValue(faaCodes) },
        // DuckDB cannot tell the type of an empty list.
        { faaCodes: LIST(VARCHAR) }
    );
    return requestedRows.getRowObjectsJson();
}
