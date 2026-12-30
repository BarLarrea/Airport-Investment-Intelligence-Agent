import type { DuckDBConnection } from "@duckdb/node-api";
import { materializeMetrics } from "../src/analytics/materialization/materializeMetrics.js";

/**
 * Saves the metrics of one airport that is too small for the ranking, so the services can run
 * and find no candidates. Shared by the tests that do not check the numbers.
 */
export async function saveMetricsOfSmallAirport(connection: DuckDBConnection): Promise<void> {
    await connection.run("INSERT INTO faa_airports VALUES ('TNY', 'NAME', 'CITY', 'ME')");
    await connection.run(`--sql
        INSERT INTO bts_route_traffic
        VALUES (2026, 8, 'TNY', 'TNY', 'XXX', 'XXX', 'F', 10, 1000, 800, 500)
    `);
    await materializeMetrics();
}
