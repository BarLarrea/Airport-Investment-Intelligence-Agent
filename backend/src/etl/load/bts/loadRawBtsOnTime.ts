import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { DuckDBConnection } from "@duckdb/node-api";
import { businessConfig } from "../../../config/businessConfig.js";
import { onTimeConfig } from "../../../config/sources/onTimeConfig.js";
import { unzipCsv } from "./unzipCsv.js";

/** Loads the raw on-time files of all configured months into `raw_bts_on_time`, one row per flight. */
export async function loadRawBtsOnTime(connection: DuckDBConnection): Promise<void> {
    // DuckDB cannot read a CSV inside a ZIP file, so the CSV files are first
    // extracted to a temporary folder, which is deleted after the load.
    const csvDir = await mkdtemp(path.join(tmpdir(), "on-time-"));
    try {
        for (const yearMonth of businessConfig.onTimeMonths) {
            const zipPath = path.join(onTimeConfig.rawDir, `${yearMonth}.zip`);
            const csvPath = path.join(csvDir, `${yearMonth}.csv`);
            await unzipCsv(zipPath, onTimeConfig.csvFileName, csvPath);
        }
        await loadCsvFiles(connection, csvDir);
    } finally {
        await rm(csvDir, { recursive: true });
    }
}

async function loadCsvFiles(connection: DuckDBConnection, csvDir: string): Promise<void> {
    // FILE_MONTH (2026-08) is taken from the file name, to validate it against FL_DATE.
    // Times stay as text (0830), because as numbers they would lose the leading zero.
    // The delay causes are empty unless the flight arrived at least 15 minutes late.
    await connection.run(
        `--sql
        CREATE OR REPLACE TABLE raw_bts_on_time AS
        SELECT
            * EXCLUDE (filename),
            parse_filename(filename, true) AS FILE_MONTH
        FROM read_csv($csvFiles, header = true, delim = ',', quote = '"', filename = true, types = {
            FL_DATE: 'VARCHAR',
            OP_UNIQUE_CARRIER: 'VARCHAR',
            ORIGIN: 'VARCHAR',
            DEST: 'VARCHAR',
            CRS_DEP_TIME: 'VARCHAR',
            DEP_TIME: 'VARCHAR',
            DEP_DELAY: 'DOUBLE',
            DEP_DEL15: 'DOUBLE',
            TAXI_OUT: 'DOUBLE',
            TAXI_IN: 'DOUBLE',
            CRS_ARR_TIME: 'VARCHAR',
            ARR_TIME: 'VARCHAR',
            ARR_DELAY: 'DOUBLE',
            ARR_DEL15: 'DOUBLE',
            CANCELLED: 'DOUBLE',
            CANCELLATION_CODE: 'VARCHAR',
            DIVERTED: 'DOUBLE',
            DUP: 'VARCHAR',
            CARRIER_DELAY: 'DOUBLE',
            WEATHER_DELAY: 'DOUBLE',
            NAS_DELAY: 'DOUBLE',
            SECURITY_DELAY: 'DOUBLE',
            LATE_AIRCRAFT_DELAY: 'DOUBLE'
        })
        `,
        { csvFiles: path.join(csvDir, "*.csv") }
    );
}
