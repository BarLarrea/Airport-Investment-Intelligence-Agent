import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { DuckDBConnection } from "@duckdb/node-api";
import { btsAirportsConfig } from "../../config/sources/btsAirportsConfig.js";
import { extractCsv } from "./extractCsv.js";

/** Loads the raw BTS airport list into the table `raw_bts_airports`. */
export async function loadRawBtsAirports(connection: DuckDBConnection): Promise<void> {
    // DuckDB cannot read a CSV inside a ZIP file, so the CSV is first extracted
    // to a temporary folder, which is deleted after the load.
    const csvDir = await mkdtemp(path.join(tmpdir(), "bts-airports-"));
    try {
        const csvPath = path.join(csvDir, "airports.csv");
        await extractCsv(btsAirportsConfig.rawFile, btsAirportsConfig.csvFileName, csvPath);
        await loadCsvFile(connection, csvPath);
    } finally {
        await rm(csvDir, { recursive: true });
    }
}

async function loadCsvFile(connection: DuckDBConnection, csvPath: string): Promise<void> {
    await connection.run(
        `--sql
        CREATE OR REPLACE TABLE raw_bts_airports AS
        SELECT *
        FROM read_csv($csvPath, header = true, delim = ',', quote = '"', types = {
            AIRPORT: 'VARCHAR',
            DISPLAY_AIRPORT_NAME: 'VARCHAR',
            DISPLAY_AIRPORT_CITY_NAME_FULL: 'VARCHAR',
            LATITUDE: 'DOUBLE',
            LONGITUDE: 'DOUBLE',
            AIRPORT_START_DATE: 'VARCHAR',
            AIRPORT_THRU_DATE: 'VARCHAR'
        })
        `,
        { csvPath }
    );
}
