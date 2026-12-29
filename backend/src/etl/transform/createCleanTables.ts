import type { DuckDBConnection } from "@duckdb/node-api";
import { createAirportCodes } from "./createAirportCodes.js";
import { createBtsFlights } from "./createBtsFlights.js";
import { createBtsRouteTraffic } from "./createBtsRouteTraffic.js";
import { createDotFares } from "./createDotFares.js";
import { createFaaAirports } from "./createFaaAirports.js";
import { createFaaRunwayClosures } from "./createFaaRunwayClosures.js";

/** Creates all the clean tables. Each table uses the ones created before it. */
export async function createCleanTables(connection: DuckDBConnection): Promise<void> {
    await createFaaAirports(connection);
    await createFaaRunwayClosures(connection);
    await createAirportCodes(connection);
    await createBtsRouteTraffic(connection);
    await createBtsFlights(connection);
    await createDotFares(connection);
}
