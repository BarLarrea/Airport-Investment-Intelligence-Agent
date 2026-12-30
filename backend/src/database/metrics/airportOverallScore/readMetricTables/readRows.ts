import { LIST, listValue, VARCHAR, type DuckDBConnection } from "@duckdb/node-api";
import { getConnection } from "../../../connection.js";

/** One row of a table, by the names of its columns. */
export type Row = Record<string, any>;

/**
 * Reads one of the metric tables, from the highest value of `orderColumn` to the lowest.
 * Airports without a value are last. With FAA codes, reads only the airports that are in the
 * table. Without codes, reads all of them.
 * Throws an error when the metrics were not saved, so nothing calculates them again.
 */
export async function readRows(
    tableName: string,
    orderColumn: string,
    faaCodes: string[] | undefined
): Promise<Row[]> {
    const connection = getConnection();
    await checkTableExists(connection, tableName);

    const order = `ORDER BY ${orderColumn} DESC NULLS LAST, faa_code`;

    if (faaCodes === undefined) {
        const allRows = await connection.runAndReadAll(
            `SELECT * FROM ${tableName} ${order}`
        );
        const rows = allRows.getRowObjectsJson();
        if (rows.length === 0) {
            throw new Error(`The table ${tableName} is empty. To fill it, run: npm run metrics`);
        }
        return rows;
    }

    const requestedRows = await connection.runAndReadAll(
        `SELECT * FROM ${tableName} WHERE list_contains($faaCodes, faa_code) ${order}`,
        { faaCodes: listValue(faaCodes) },
        // DuckDB cannot tell the type of an empty list.
        { faaCodes: LIST(VARCHAR) }
    );
    return requestedRows.getRowObjectsJson();
}

async function checkTableExists(
    connection: DuckDBConnection,
    tableName: string
): Promise<void> {
    const result = await connection.runAndReadAll(
        "SELECT table_name FROM duckdb_tables() WHERE table_name = $tableName",
        { tableName }
    );
    const foundTables = result.getRowObjectsJson();
    if (foundTables.length === 0) {
        throw new Error(`The table ${tableName} is missing. To create it, run: npm run metrics`);
    }
}
