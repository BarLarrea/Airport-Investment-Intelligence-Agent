import type { DuckDBConnection } from "@duckdb/node-api";
import { loadRawBtsAirports } from "./bts/loadRawBtsAirports.js";
import { loadRawBtsTraffic } from "./bts/loadRawBtsTraffic.js";
import { loadRawFaaAirports } from "./faa/loadRawFaaAirports.js";

/** Loads all the raw files into the database as raw tables. */
export async function loadRawTables(connection: DuckDBConnection): Promise<void> {
    await loadRawFaaAirports(connection);
    await loadRawBtsAirports(connection);
    await loadRawBtsTraffic(connection);
    console.log("Loaded the raw tables");
}
