import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { DuckDBInstance } from "@duckdb/node-api";
import { ZodError } from "zod";
import { expansionCandidatesTool } from "../../../src/agent/tools/expansionCandidatesTool.js";
import { setConnection } from "../../../src/database/connection.js";
import { createEmptyTables } from "../../createEmptyTables.js";
import { saveMetricsOfSmallAirport } from "../../saveMetricsOfSmallAirport.js";

describe("expansionCandidatesTool", () => {
    // The tables hold one small airport, because these tests check only what is searched.
    // The ranking is checked in the tests of the service.
    before(async () => {
        const database = await DuckDBInstance.create(":memory:");
        const connection = await database.connect();
        await createEmptyTables(connection);
        setConnection(connection);
        await saveMetricsOfSmallAirport(connection);
    });

    const validInputs = [
        { input: {}, searchedStates: "all" },
        { input: { states: ["MA"] }, searchedStates: ["MA"] },
        {
            input: { region: "New England" },
            searchedStates: ["CT", "MA", "ME", "NH", "RI", "VT"]
        },
        {
            input: { states: ["NY"], region: "New England" },
            searchedStates: ["NY", "CT", "MA", "ME", "NH", "RI", "VT"]
        }
    ];
    for (const { input, searchedStates } of validInputs) {
        test(`searches the right states for ${JSON.stringify(input)}`, async () => {
            const result = await expansionCandidatesTool.run(input);
            assert.deepEqual(result.searchedStates, searchedStates);
        });
    }

    const invalidInputs = [
        { states: ["XX"] },
        { states: ["Massachusetts"] },
        { states: [] },
        { state: "MA" },
        { region: "Midwest" },
        { limit: 0 },
        { limit: 1000 }
    ];
    for (const input of invalidInputs) {
        test(`rejects the input ${JSON.stringify(input)}`, async () => {
            await assert.rejects(expansionCandidatesTool.run(input), ZodError);
        });
    }

    test("shows the model the allowed regions", () => {
        const properties = expansionCandidatesTool.definition.input_schema.properties as {
            region: { enum: string[] };
        };
        assert.deepEqual(properties.region.enum, ["New England"]);
    });
});
