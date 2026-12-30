// Builds the database in four steps:
//   1. Extract    download the raw files from the FAA and BTS
//   2. Load       copy the raw files into raw tables in DuckDB
//   3. Validate   stop if the raw data is missing or not possible
//   4. Transform  create the clean tables that the analysis uses

import { DuckDBInstance } from "@duckdb/node-api";
import { appConfig } from "../config/appConfig.js";
import { runStep } from "../runStep.js";
import { extractSources } from "./extract/extractSources.js";
import { loadRawTables } from "./load/loadRawTables.js";
import { createCleanTables } from "./transform/createCleanTables.js";
import { validateRawData } from "./validateRawData.js";

// With --skip-download, step 1 is skipped and the raw files on disk are used.
const skipDownload = process.argv.includes("--skip-download");

let isDownloading = false;

try {
    // ----- Step 1: Extract -----
    if (!skipDownload) {
        isDownloading = true;
        await extractSources();
        isDownloading = false;
    }

    // Opens the database file, or creates it on the first run.
    const database = await runStep("Opening the database", () =>
        DuckDBInstance.create(appConfig.databaseFile)
    );
    const connection = await database.connect();

    // ----- Step 2: Load -----
    await runStep("Loading the raw tables", () => loadRawTables(connection));

    // ----- Step 3: Validate -----
    await runStep("Validating the raw tables", () => validateRawData(connection));

    // ----- Step 4: Transform -----
    await runStep("Creating the clean tables", () => createCleanTables(connection));

    // Closing writes everything to the file and releases it for other programs.
    connection.closeSync();
    database.closeSync();
    console.log(`Saved the database to ${appConfig.databaseFile}`);
} catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`\nETL failed at: ${message}`);
    if (isDownloading) {
        console.error("The database was not changed.");
        console.error("To use the files that were downloaded before, run: npm run etl:skip-download");
    }
    process.exitCode = 1;
}
