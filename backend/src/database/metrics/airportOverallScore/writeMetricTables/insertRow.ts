import type { DuckDBConnection, DuckDBType, DuckDBValue } from "@duckdb/node-api";

/**
 * Adds one row to a table. The names of the fields in the row are the names of the columns.
 * `listTypes` holds the type of each list column, because DuckDB cannot tell the type of an
 * empty list.
 */
export async function insertRow(
    connection: DuckDBConnection,
    tableName: string,
    row: Record<string, DuckDBValue>,
    listTypes: Record<string, DuckDBType> = {}
): Promise<void> {
    const columns = Object.keys(row);
    const columnNames = columns.join(", ");
    // Every value is sent separately from the SQL text, as $score for the column score.
    const parameters = columns.map((column) => `$${column}`).join(", ");

    await connection.run(
        `INSERT INTO ${tableName} (${columnNames}) VALUES (${parameters})`,
        row,
        listTypes
    );
}
