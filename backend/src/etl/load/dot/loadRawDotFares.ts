import type { DuckDBConnection } from "@duckdb/node-api";
import { dotFaresConfig } from "../../../config/sources/dotFaresConfig.js";

/** Loads the raw DOT file into the table `raw_dot_fares`, one row per airport pair and quarter. */
export async function loadRawDotFares(connection: DuckDBConnection): Promise<void> {
    // DOT sends every value as text, so read_json converts the numbers.
    await connection.run(
        `--sql
        CREATE OR REPLACE TABLE raw_dot_fares AS
        SELECT *
        FROM read_json($rawFile, columns = {
            year: 'INTEGER',
            quarter: 'INTEGER',
            airport_1: 'VARCHAR',
            airport_2: 'VARCHAR',
            nsmiles: 'DOUBLE',
            passengers: 'DOUBLE',
            fare: 'DOUBLE'
        })
        `,
        { rawFile: dotFaresConfig.rawFile }
    );
}
