import type { DuckDBConnection } from "@duckdb/node-api";
import { faaRunwayClosuresConfig } from "../../config/faaRunwayClosuresConfig.js";

/** Loads the file of runway closures into the table `raw_faa_runway_closures`, one row per closure. */
export async function loadRawFaaRunwayClosures(connection: DuckDBConnection): Promise<void> {
    await connection.run(
        `--sql
        CREATE OR REPLACE TABLE raw_faa_runway_closures AS
        SELECT *
        FROM read_csv($rawFile, header = true, delim = ',', quote = '"', types = {
            airport: 'VARCHAR',
            runways: 'VARCHAR',
            start_date: 'DATE',
            end_date: 'DATE',
            impact: 'VARCHAR',
            report_date: 'DATE',
            source_url: 'VARCHAR'
        })
        `,
        { rawFile: faaRunwayClosuresConfig.rawFile }
    );
}
