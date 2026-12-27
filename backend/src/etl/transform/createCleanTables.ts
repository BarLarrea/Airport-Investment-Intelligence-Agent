import type { DuckDBConnection } from "@duckdb/node-api";
import { createAirportCodes } from "./createAirportCodes.js";
import { createBtsRouteTraffic } from "./createBtsRouteTraffic.js";
import { createFaaAirports } from "./createFaaAirports.js";

/** Creates all the clean tables. Each table uses the ones created before it. */
export async function createCleanTables(connection: DuckDBConnection): Promise<void> {
    await createFaaAirports(connection);
    await createAirportCodes(connection);
    await createBtsRouteTraffic(connection);
    console.log("Created the clean tables");
}
