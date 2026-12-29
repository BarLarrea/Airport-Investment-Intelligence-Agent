// Holds the one connection to the DuckDB file. Only the repositories and `metrics/` use it.
// The ETL opens its own connection, because it writes to the file.

import { DuckDBInstance, type DuckDBConnection } from "@duckdb/node-api";
import { appConfig } from "../config/appConfig.js";

let currentConnection: DuckDBConnection | undefined;

/** Opens the database file for reading only. Called once, when the application starts. */
export async function connectToDatabase(): Promise<void> {
    const database = await DuckDBInstance.create(appConfig.databaseFile, {
        access_mode: "READ_ONLY"
    });
    const connection = await database.connect();
    setConnection(connection);
}

/** Sets the connection directly. The tests use it to work with a small database in memory. */
export function setConnection(connection: DuckDBConnection): void {
    currentConnection = connection;
}

export function getConnection(): DuckDBConnection {
    if (currentConnection === undefined) {
        throw new Error("The database is not connected. Call connectToDatabase first.");
    }
    return currentConnection;
}
