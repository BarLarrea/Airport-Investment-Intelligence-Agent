import assert from "node:assert/strict";
import { test } from "node:test";
import { DuckDBInstance } from "@duckdb/node-api";
import { createFaaRunwayClosures } from "../../../src/etl/transform/createFaaRunwayClosures.js";

test("createFaaRunwayClosures converts the impact and marks planned dates", async () => {
    const database = await DuckDBInstance.create(":memory:");
    const connection = await database.connect();
    await connection.run(`--sql
        CREATE TABLE raw_faa_runway_closures (
            airport VARCHAR,
            runways VARCHAR,
            start_date DATE,
            end_date DATE,
            impact VARCHAR,
            report_date DATE,
            source_url VARCHAR
        )
    `);
    await connection.run(`--sql
        INSERT INTO raw_faa_runway_closures VALUES
            ('DEN', '17L/35R', '2025-10-13', '2025-11-12', 'Y', '2026-01-01', 'https://faa.example/q1#page=70'),
            ('MIA', '8L/26R', '2026-09-08', '2026-10-12', 'R', '2026-07-01', 'https://faa.example/q3#page=37')
    `);

    await createFaaRunwayClosures(connection);

    const result = await connection.runAndReadAll("SELECT * FROM faa_runway_closures");
    assert.deepEqual(result.getRowObjectsJson(), [
        {
            faa_code: "DEN",
            runways: "17L/35R",
            start_date: "2025-10-13",
            end_date: "2025-11-12",
            expected_impact: "moderate",
            are_dates_planned: false,
            source_url: "https://faa.example/q1#page=70"
        },
        {
            faa_code: "MIA",
            runways: "8L/26R",
            start_date: "2026-09-08",
            end_date: "2026-10-12",
            expected_impact: "high",
            are_dates_planned: true,
            source_url: "https://faa.example/q3#page=37"
        }
    ]);
});
