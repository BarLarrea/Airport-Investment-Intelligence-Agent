import type { DuckDBConnection } from "@duckdb/node-api";
import { loadRawBtsAirports } from "./bts/loadRawBtsAirports.js";
import { loadRawBtsOnTime } from "./bts/loadRawBtsOnTime.js";
import { loadRawBtsTraffic } from "./bts/loadRawBtsTraffic.js";
import { loadRawDotFares } from "./dot/loadRawDotFares.js";
import { loadRawFaaAirports } from "./faa/loadRawFaaAirports.js";
import { loadRawFaaRunwayClosures } from "./faa/loadRawFaaRunwayClosures.js";

/** Loads all the raw files into the database as raw tables. */
export async function loadRawTables(connection: DuckDBConnection): Promise<void> {
    await loadRawFaaAirports(connection);
    await loadRawFaaRunwayClosures(connection);
    await loadRawBtsAirports(connection);
    await loadRawBtsTraffic(connection);
    await loadRawBtsOnTime(connection);
    await loadRawDotFares(connection);
}
