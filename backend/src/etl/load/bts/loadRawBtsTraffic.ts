import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { DuckDBConnection } from "@duckdb/node-api";
import { businessConfig } from "../../../config/businessConfig.js";
import { t100Config } from "../../../config/sources/t100Config.js";
import { unzipCsv } from "./unzipCsv.js";

/** Loads the raw T-100 files of all configured years into the table `raw_bts_traffic`. */
export async function loadRawBtsTraffic(
    connection: DuckDBConnection
): Promise<void> {
    // DuckDB cannot read a CSV inside a ZIP file, so the CSV files are first
    // extracted to a temporary folder, which is deleted after the load.
    const csvDir = await mkdtemp(path.join(tmpdir(), "t100-"));
    try {
        for (const year of businessConfig.trafficYears) {
            const zipPath = path.join(t100Config.rawDir, `${year}.zip`);
            const csvPath = path.join(csvDir, `${year}.csv`);
            await unzipCsv(zipPath, t100Config.csvFileName, csvPath);
        }
        await loadCsvFiles(connection, csvDir);
    } finally {
        await rm(csvDir, { recursive: true });
    }
}

async function loadCsvFiles(
    connection: DuckDBConnection,
    csvDir: string
): Promise<void> {
    // FILE_YEAR is taken from the file name, to validate it against the YEAR column.
    // BTS writes counts with decimals (10.00), so they are loaded as DOUBLE.
    await connection.run(
        `--sql
        CREATE OR REPLACE TABLE raw_bts_traffic AS
        SELECT
            * EXCLUDE (filename),
            CAST(parse_filename(filename, true) AS INTEGER) AS FILE_YEAR
        FROM read_csv($csvFiles, header = true, delim = ',', quote = '"', filename = true, types = {
            YEAR: 'INTEGER',
            MONTH: 'INTEGER',
            ORIGIN: 'VARCHAR',
            DEST: 'VARCHAR',
            DEST_CITY_NAME: 'VARCHAR',
            UNIQUE_CARRIER: 'VARCHAR',
            CLASS: 'VARCHAR',
            DISTANCE: 'DOUBLE',
            DEPARTURES_PERFORMED: 'DOUBLE',
            SEATS: 'DOUBLE',
            PASSENGERS: 'DOUBLE'
        })
        `,
        { csvFiles: path.join(csvDir, "*.csv") }
    );
}
