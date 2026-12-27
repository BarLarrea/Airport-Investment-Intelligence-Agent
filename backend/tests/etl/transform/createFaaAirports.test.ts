import assert from "node:assert/strict";
import { test } from "node:test";
import { DuckDBInstance } from "@duckdb/node-api";
import { createFaaAirports } from "../../../src/etl/transform/createFaaAirports.js";

test("createFaaAirports renames the columns and converts the use code and the date", async () => {
    const database = await DuckDBInstance.create(":memory:");
    const connection = await database.connect();
    await connection.run(`--sql
        CREATE TABLE raw_faa_airports AS
        SELECT
            '02187.' AS SITE_NO,
            'SFO' AS ARPT_ID,
            'KSFO' AS ICAO_ID,
            'SAN FRANCISCO INTL' AS ARPT_NAME,
            'SAN FRANCISCO' AS CITY,
            'CA' AS STATE_CODE,
            37.5::DOUBLE AS LAT_DECIMAL,
            -122.25::DOUBLE AS LONG_DECIMAL,
            'PU' AS FACILITY_USE_CODE,
            'I E' AS FAR_139_TYPE_CODE,
            '2026/11/26' AS EFF_DATE
    `);

    await createFaaAirports(connection);

    const result = await connection.runAndReadAll("SELECT * FROM faa_airports");
    assert.deepEqual(result.getRowObjectsJson(), [
        {
            faa_code: "SFO",
            icao_code: "KSFO",
            site_number: "02187.",
            name: "SAN FRANCISCO INTL",
            city: "SAN FRANCISCO",
            state: "CA",
            latitude: 37.5,
            longitude: -122.25,
            is_public_use: true,
            part_139_certificate: "I E",
            effective_date: "2026-11-26"
        }
    ]);
});
