import assert from "node:assert/strict";
import { test } from "node:test";
import { DuckDBInstance } from "@duckdb/node-api";
import { createDotFares } from "../../../src/etl/transform/createDotFares.js";

test("createDotFares adds the FAA codes and keeps a fare without a known airport", async () => {
    const database = await DuckDBInstance.create(":memory:");
    const connection = await database.connect();
    await connection.run(`--sql
        CREATE TABLE airport_codes AS
        SELECT * FROM (VALUES ('SFO', 'SFO'), ('AZA', 'IWA')) AS t(bts_code, faa_code)
    `);
    await connection.run(`--sql
        CREATE TABLE raw_dot_fares (
            year INTEGER, quarter INTEGER, airport_1 VARCHAR, airport_2 VARCHAR,
            nsmiles DOUBLE, passengers DOUBLE, fare DOUBLE
        )
    `);
    await connection.run(`--sql
        INSERT INTO raw_dot_fares VALUES
            (2026, 2, 'AZA', 'SFO', 651, 120.5, 107.2124735),
            (2026, 2, 'SFO', 'XXX', 900, 10, 250)
    `);

    await createDotFares(connection);

    const result = await connection.runAndReadAll("SELECT * FROM dot_fares");
    assert.deepEqual(result.getRowObjectsJson(), [
        {
            year: 2026,
            quarter: 2,
            airport_1_bts_code: "AZA",
            airport_1_faa_code: "IWA",
            airport_2_bts_code: "SFO",
            airport_2_faa_code: "SFO",
            distance_miles: 651,
            passengers_per_day: 120.5,
            average_fare_usd: 107.21
        },
        {
            year: 2026,
            quarter: 2,
            airport_1_bts_code: "SFO",
            airport_1_faa_code: "SFO",
            airport_2_bts_code: "XXX",
            airport_2_faa_code: null,
            distance_miles: 900,
            passengers_per_day: 10,
            average_fare_usd: 250
        }
    ]);
});
