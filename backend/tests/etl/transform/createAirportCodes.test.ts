import assert from "node:assert/strict";
import { test } from "node:test";
import { DuckDBInstance } from "@duckdb/node-api";
import { createAirportCodes } from "../../../src/etl/transform/createAirportCodes.js";

test("createAirportCodes matches by code and location, and leaves out doubtful codes", async () => {
    const database = await DuckDBInstance.create(":memory:");
    const connection = await database.connect();

    await connection.run(`--sql
        CREATE TABLE faa_airports AS
        SELECT * FROM (VALUES
            ('SFO', 37.619, -122.375),
            ('IWA', 33.308, -111.655),
            ('SAW', 46.349,  -87.396),
            ('AA1', 40.000,  -90.000),
            ('AA2', 40.010,  -90.000)
        ) AS t(faa_code, latitude, longitude)
    `);
    await connection.run(`--sql
        CREATE TABLE raw_bts_airports AS
        SELECT * FROM (VALUES
            ('SFO', 37.619, -122.375, NULL),
            ('AZA', 33.307, -111.656, '6/30/2025 12:00:00 AM'), -- renamed, two periods
            ('AZA', 33.308, -111.655, NULL),
            ('MQT', 46.349,  -87.396, NULL),
            ('SAW', 46.354,  -87.395, '1/31/2002 12:00:00 AM'), -- Marquette, expired
            ('SAW', 40.895,   29.315, NULL),                    -- Istanbul
            ('AMB', 40.005,  -90.000, NULL),                    -- fits both AA1 and AA2
            ('HEL', 37.620, -122.370, NULL)                     -- heliport without traffic
        ) AS t(AIRPORT, LATITUDE, LONGITUDE, AIRPORT_THRU_DATE)
    `);
    await connection.run(`--sql
        CREATE TABLE raw_bts_traffic AS
        SELECT * FROM (VALUES
            ('SFO', 'AZA'),
            ('MQT', 'SFO'),
            ('SAW', 'AMB')
        ) AS t(ORIGIN, DEST)
    `);

    await createAirportCodes(connection);

    const result = await connection.runAndReadAll("SELECT * FROM airport_codes ORDER BY bts_code");
    assert.deepEqual(result.getRowObjectsJson(), [
        { bts_code: "AZA", faa_code: "IWA", match_method: "geographic" },
        { bts_code: "MQT", faa_code: "SAW", match_method: "geographic" },
        { bts_code: "SFO", faa_code: "SFO", match_method: "exact" }
    ]);
});
