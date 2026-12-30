// Holds the one connection to the DuckDB file. Only the repositories use it. The server opens
// it for reading, and the calculation of the metrics opens it for writing.
// The ETL does not use it, and opens its own connection.

import { existsSync } from "node:fs";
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

/**
 * Opens the database file for writing, runs the work and closes the file. Closing writes
 * everything to the file and releases it for other programs.
 */
export async function writeToDatabase(work: () => Promise<void>): Promise<void> {
    // Without this check, DuckDB would create a new and empty database file.
    if (!existsSync(appConfig.databaseFile)) {
        throw new Error("There is no database yet. To create it, run: npm run etl");
    }

    const database = await DuckDBInstance.create(appConfig.databaseFile);
    const connection = await database.connect();
    setConnection(connection);
    try {
        await work();
    } finally {
        connection.closeSync();
        database.closeSync();
        currentConnection = undefined;
    }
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
