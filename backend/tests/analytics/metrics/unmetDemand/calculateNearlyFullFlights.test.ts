import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { DuckDBInstance, type DuckDBConnection } from "@duckdb/node-api";
import { setConnection } from "../../../../src/database/connection.js";
import { calculateNearlyFullFlights } from "../../../../src/analytics/metrics/unmetDemand/calculateNearlyFullFlights.js";
import { createEmptyTables } from "../../../createEmptyTables.js";

describe("calculateNearlyFullFlights", () => {
    let connection: DuckDBConnection;

    beforeEach(async () => {
        const database = await DuckDBInstance.create(":memory:");
        connection = await database.connect();
        setConnection(connection);
        await createEmptyTables(connection);
    });

    /** Adds one month of a route from the airport. Every flight has 100 seats. */
    async function addRoute(
        faaCode: string,
        dest: string,
        month: number,
        flights: number,
        occupancy: number
    ) {
        await connection.run(
            `INSERT INTO bts_route_traffic
             VALUES (2026, $month, $faaCode, $faaCode, $dest, $dest, 'F', $flights, $seats, $passengers, 500)`,
            { month, faaCode, dest, flights, seats: flights * 100, passengers: flights * occupancy }
        );
    }

    test("counts the flights of the routes and months from 90% occupancy", async () => {
        await addRoute("SFO", "EWR", 6, 30, 90);
        await addRoute("SFO", "EWR", 7, 30, 89);
        await addRoute("SFO", "LAX", 6, 40, 70);

        const { airports } = await calculateNearlyFullFlights();
        assert.deepEqual(airports.get("SFO"), {
            flights: 100,
            nearlyFullFlights: 30,
            nearlyFullPercent: 30
        });
    });

    test("calculates the whole country from all the flights together", async () => {
        await addRoute("SFO", "EWR", 6, 10, 95);
        await addRoute("LAX", "EWR", 6, 90, 70);

        const { airports, nationalPercent } = await calculateNearlyFullFlights();
        assert.equal(airports.get("LAX")?.nearlyFullPercent, 0);
        assert.equal(nationalPercent, 10);
    });

    test("returns no percent when there are no flights", async () => {
        const { airports, nationalPercent } = await calculateNearlyFullFlights();
        assert.equal(airports.size, 0);
        assert.equal(nationalPercent, null);
    });
});
