import path from "node:path";
import { DuckDBInstance, type DuckDBConnection } from "@duckdb/node-api";
import { appConfig } from "../config/appConfig.js";
import { businessConfig } from "../config/businessConfig.js";
import { btsAirportsConfig } from "../config/sources/btsAirportsConfig.js";
import { faaAirportsConfig } from "../config/sources/faaAirportsConfig.js";
import { t100Config } from "../config/sources/t100Config.js";
import { fetchBtsAirports } from "./extract/bts/btsAirportsClient.js";
import { fetchAirportsRaw } from "./extract/faa/faaAirportsClient.js";
import { saveRawFile } from "./extract/saveRawFile.js";
import { fetchT100Year } from "./extract/bts/t100Client.js";
import { loadRawFaaAirports } from "./load/faa/loadRawFaaAirports.js";
import { loadRawBtsAirports } from "./load/bts/loadRawBtsAirports.js";
import { loadRawBtsTraffic } from "./load/bts/loadRawBtsTraffic.js";
import { createAirportCodes } from "./transform/createAirportCodes.js";
import { createBtsRouteTraffic } from "./transform/createBtsRouteTraffic.js";
import { createFaaAirports } from "./transform/createFaaAirports.js";
import { validateRawData } from "./validateRawData.js";

/** The part of the FAA response that is summarized here. */
type AirportsResponse = {
    features: { attributes: { EFF_DATE?: string } }[];
};

// With --skip-download, the run uses the raw files that are already on disk.
const skipDownload = process.argv.includes("--skip-download");

try {
    if (skipDownload) {
        console.log("Skipping the download, using the raw files on disk");
    } else {
        await extractSources();
    }

    // Opens the database file, or creates it on the first run.
    const database = await DuckDBInstance.create(appConfig.databaseFile);
    const connection = await database.connect();

    await loadRawFaaAirports(connection);
    await printTable(connection, "raw_faa_airports");

    await loadRawBtsAirports(connection);
    await printTable(connection, "raw_bts_airports");

    await loadRawBtsTraffic(connection);
    await printTable(connection, "raw_bts_traffic");

    await validateRawData(connection);
    console.log("\nThe raw data is valid");

    await createFaaAirports(connection);
    await printTable(connection, "faa_airports");

    await createAirportCodes(connection);
    await printTable(connection, "airport_codes");

    await createBtsRouteTraffic(connection);
    await printTable(connection, "bts_route_traffic");

    // Closing writes everything to the file and releases it for other programs.
    connection.closeSync();
    database.closeSync();
    console.log(`\nSaved the database to ${appConfig.databaseFile}`);
} catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`ETL failed: ${message}`);
    process.exitCode = 1;
}

/** Downloads all the sources and saves them as raw files. */
async function extractSources(): Promise<void> {
    const raw = await fetchAirportsRaw();
    await saveRawFile(faaAirportsConfig.rawFile, raw);

    const body: AirportsResponse = JSON.parse(raw);
    const airportCount = body.features.length;
    const effectiveDate = body.features[0]?.attributes.EFF_DATE ?? "unknown";
    console.log(
        `Saved ${airportCount} FAA airports (effective ${effectiveDate}) to ${faaAirportsConfig.rawFile}`
    );

    const btsAirportsZip = await fetchBtsAirports();
    await saveRawFile(btsAirportsConfig.rawFile, btsAirportsZip);
    console.log(`Saved the BTS airport list to ${btsAirportsConfig.rawFile}`);

    // T-100 traffic is downloaded one year at a time.
    for (const year of businessConfig.trafficYears) {
        const zipFile = await fetchT100Year(year);
        const filePath = path.join(t100Config.rawDir, `${year}.zip`);
        await saveRawFile(filePath, zipFile);
        console.log(`Saved T-100 traffic for ${year} to ${filePath}`);
    }
}

/** Prints the row count of a table and its first five rows. */
async function printTable(connection: DuckDBConnection, tableName: string): Promise<void> {
    const countResult = await connection.runAndReadAll(`SELECT count(*) FROM ${tableName}`);
    const rowCount = countResult.getRows()[0]?.[0];
    console.log(`\n${tableName}: ${rowCount} rows. First five:`);

    const sampleResult = await connection.runAndReadAll(`SELECT * FROM ${tableName} LIMIT 5`);
    console.table(sampleResult.getRowObjectsJson());
}
