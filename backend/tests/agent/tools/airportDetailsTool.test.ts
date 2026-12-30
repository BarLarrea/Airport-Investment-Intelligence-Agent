import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { DuckDBInstance } from "@duckdb/node-api";
import { runTool } from "../../../src/agent/tools/runTool.js";
import { setConnection } from "../../../src/database/connection.js";
import { createEmptyTables } from "../../createEmptyTables.js";
import { saveMetricsOfSmallAirport } from "../../saveMetricsOfSmallAirport.js";

describe("airportDetailsTool", () => {
    // The tables hold one small airport, because these tests check only what the model may send.
    before(async () => {
        const database = await DuckDBInstance.create(":memory:");
        const connection = await database.connect();
        await createEmptyTables(connection);
        setConnection(connection);
        await saveMetricsOfSmallAirport(connection);
    });

    test("searches the airports that the model sent", async () => {
        const outcome = await runTool("findAirportDetails", { airports: ["LAX", "SNA"] });
        assert.deepEqual(outcome, {
            succeeded: true,
            result: {
                period: { from: "2025-10", to: "2026-09" },
                airports: [],
                codesWithoutData: ["LAX", "SNA"]
            }
        });
    });

    const invalidInputs = [
        {},
        { airports: [] },
        { airports: ["lax"] },
        { airports: ["Los Angeles"] },
        { airports: Array(11).fill("LAX") },
        { airports: ["LAX"], state: "CA" }
    ];
    for (const input of invalidInputs) {
        test(`tells the model that the input is wrong: ${JSON.stringify(input)}`, async () => {
            const outcome = await runTool("findAirportDetails", input);
            assert.equal(outcome.succeeded, false);
        });
    }
});
