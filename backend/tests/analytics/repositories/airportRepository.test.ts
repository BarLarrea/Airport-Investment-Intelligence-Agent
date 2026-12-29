import assert from "node:assert/strict";
import { test } from "node:test";
import { DuckDBInstance } from "@duckdb/node-api";
import { setConnection } from "../../../src/database/connection.js";
import { findAirports } from "../../../src/analytics/repositories/airportRepository.js";

test("findAirports returns the details of every airport, in the order of the codes", async () => {
    const database = await DuckDBInstance.create(":memory:");
    const connection = await database.connect();
    setConnection(connection);
    await connection.run(`--sql
        CREATE TABLE faa_airports AS
        SELECT * FROM (VALUES
            ('SNA', 'KSNA', 'JOHN WAYNE/ORANGE COUNTY', 'SANTA ANA', 'CA'),
            ('BOS', 'KBOS', 'GENERAL EDWARD LAWRENCE LOGAN INTL', 'BOSTON', 'MA')
        ) AS airports (faa_code, icao_code, name, city, state)
    `);

    const airports = await findAirports();
    assert.deepEqual(airports, [
        { faaCode: "BOS", name: "GENERAL EDWARD LAWRENCE LOGAN INTL", city: "BOSTON", state: "MA" },
        { faaCode: "SNA", name: "JOHN WAYNE/ORANGE COUNTY", city: "SANTA ANA", state: "CA" }
    ]);
});
