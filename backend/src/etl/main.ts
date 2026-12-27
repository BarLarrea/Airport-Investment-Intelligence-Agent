// Builds the database in four steps:
//   1. Extract    download the raw files from the FAA and BTS
//   2. Load       copy the raw files into raw tables in DuckDB
//   3. Validate   stop if the raw data is missing or not possible
//   4. Transform  create the clean tables that the analysis uses

import { DuckDBInstance } from "@duckdb/node-api";
import { appConfig } from "../config/appConfig.js";
import { extractSources } from "./extract/extractSources.js";
import { loadRawTables } from "./load/loadRawTables.js";
import { createCleanTables } from "./transform/createCleanTables.js";
import { validateRawData } from "./validateRawData.js";

// With --skip-download, step 1 is skipped and the raw files on disk are used.
const skipDownload = process.argv.includes("--skip-download");

try {
    // ----- Step 1: Extract -----
    if (!skipDownload) {
        await extractSources();
    }

    // Opens the database file, or creates it on the first run.
    const database = await DuckDBInstance.create(appConfig.databaseFile);
    const connection = await database.connect();

    // ----- Step 2: Load -----
    await loadRawTables(connection);

    // ----- Step 3: Validate -----
    await validateRawData(connection);

    // ----- Step 4: Transform -----
    await createCleanTables(connection);

    // Closing writes everything to the file and releases it for other programs.
    connection.closeSync();
    database.closeSync();
    console.log(`Saved the database to ${appConfig.databaseFile}`);
} catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`ETL failed: ${message}`);
    process.exitCode = 1;
}
