import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import { DuckDBInstance } from "@duckdb/node-api";
import { flightDistancesTool } from "../../../src/agent/tools/flightDistancesTool.js";
import { runTool } from "../../../src/agent/tools/runTool.js";
import { setConnection } from "../../../src/database/connection.js";
import { createEmptyTables } from "../../createEmptyTables.js";

describe("flightDistancesTool", () => {
    // One airport with 3 flights of 2,600 miles, and 6 flights of 100 miles.
    before(async () => {
        const database = await DuckDBInstance.create(":memory:");
        const connection = await database.connect();
        setConnection(connection);
        await createEmptyTables(connection);
        await connection.run("INSERT INTO faa_airports VALUES ('ANC', 'TED STEVENS', 'ANCHORAGE', 'AK')");
        await connection.run(`--sql
            INSERT INTO bts_route_traffic VALUES
            (2026, 8, 'ANC', 'ANC', 'MSP', 'MSP', 'F', 3, 300, 200, 2600),
            (2026, 8, 'ANC', 'ANC', 'FAI', 'FAI', 'F', 6, 600, 400, 100)
        `);
    });

    test("uses the usual limits, and rounds the percents", async () => {
        const result = await flightDistancesTool.run({ airports: ["ANC", "ZZZ"] });
        assert.deepEqual(result.limits, { shortUpToMiles: 932.1, mediumUpToMiles: 2485.5 });
        assert.equal(result.airports[0]?.name, "TED STEVENS");
        assert.equal(result.airports[0]?.allFlights.short.percent, 66.67);
        assert.equal(result.airports[0]?.allFlights.long.percent, 33.33);
        assert.deepEqual(result.codesWithoutData, ["ZZZ"]);
    });

    test("uses the limit that the user asked for", async () => {
        const result = await flightDistancesTool.run({ airports: ["ANC"], mediumUpToMiles: 3000 });
        assert.equal(result.limits.mediumUpToMiles, 3000);
        assert.equal(result.airports[0]?.allFlights.long.percent, 0);
    });

    test("shows the model that only the airports are required", () => {
        assert.deepEqual(flightDistancesTool.definition.input_schema.required, ["airports"]);
    });

    const invalidInputs = [
        {},
        { airports: ["Anchorage"] },
        { airports: ["ANC"], mediumUpToMiles: "3000" },
        { airports: ["ANC"], shortUpToMiles: 0 },
        { airports: ["ANC"], shortUpToMiles: 3000 }
    ];
    for (const input of invalidInputs) {
        test(`tells the model that the input is wrong: ${JSON.stringify(input)}`, async () => {
            const outcome = await runTool("findFlightDistances", input);
            assert.equal(outcome.succeeded, false);
        });
    }
});
