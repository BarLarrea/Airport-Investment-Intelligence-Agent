import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { DuckDBInstance, type DuckDBConnection } from "@duckdb/node-api";
import { createBtsRouteTraffic } from "../../../src/etl/transform/createBtsRouteTraffic.js";

describe("createBtsRouteTraffic", () => {
    let connection: DuckDBConnection;

    // Every test starts with an empty raw table and a small code dictionary.
    beforeEach(async () => {
        const database = await DuckDBInstance.create(":memory:");
        connection = await database.connect();

        await connection.run(`--sql
            CREATE TABLE airport_codes AS
            SELECT * FROM (VALUES
                ('SFO', 'SFO'),
                ('AZA', 'IWA'),
                ('MQT', 'SAW')
            ) AS t(bts_code, faa_code)
        `);
        await connection.run(`--sql
            CREATE TABLE raw_bts_traffic (
                YEAR INTEGER,
                MONTH INTEGER,
                ORIGIN VARCHAR,
                DEST VARCHAR,
                DEST_CITY_NAME VARCHAR,
                UNIQUE_CARRIER VARCHAR,
                CLASS VARCHAR,
                DISTANCE DOUBLE,
                DEPARTURES_PERFORMED DOUBLE,
                SEATS DOUBLE,
                PASSENGERS DOUBLE
            )
        `);
    });

    async function readRows(query: string) {
        const result = await connection.runAndReadAll(query);
        return result.getRowObjectsJson();
    }

    test("merges split rows of the same service and sums their numbers", async () => {
        await connection.run(`--sql
            INSERT INTO raw_bts_traffic VALUES
                (2026, 8, 'AZA', 'SFO', 'San Francisco, CA', 'G4', 'F', 650, 100, 18000, 15000),
                (2026, 8, 'AZA', 'SFO', 'San Francisco, CA', 'G4', 'F', 650, 50, 4000, 3000)
        `);

        await createBtsRouteTraffic(connection);

        assert.deepEqual(await readRows("SELECT * FROM bts_route_traffic"), [
            {
                year: 2026,
                month: 8,
                origin_bts_code: "AZA",
                origin_faa_code: "IWA",
                dest_bts_code: "SFO",
                dest_faa_code: "SFO",
                dest_city: "San Francisco, CA",
                carrier_code: "G4",
                service_class: "F",
                distance_miles: 650,
                departures: 150,
                seats: 22000,
                passengers: 18000
            }
        ]);
    });

    test("keeps different months, carriers and service classes in separate rows", async () => {
        await connection.run(`--sql
            INSERT INTO raw_bts_traffic VALUES
                (2026, 8, 'AZA', 'SFO', 'San Francisco, CA', 'G4', 'F', 650, 10, 1800, 1500),
                (2026, 7, 'AZA', 'SFO', 'San Francisco, CA', 'G4', 'F', 650, 10, 1800, 1500),
                (2026, 8, 'AZA', 'SFO', 'San Francisco, CA', 'UA', 'F', 650, 10, 1800, 1500),
                (2026, 8, 'AZA', 'SFO', 'San Francisco, CA', 'G4', 'G', 650, 10, 0, 0)
        `);

        await createBtsRouteTraffic(connection);

        assert.deepEqual(await readRows("SELECT COUNT(*)::INTEGER AS n FROM bts_route_traffic"), [
            { n: 4 }
        ]);
    });

    test("removes rows without flights", async () => {
        await connection.run(`--sql
            INSERT INTO raw_bts_traffic VALUES
                (2026, 8, 'SFO', 'AZA', 'Phoenix, AZ', 'G4', 'F', 650, 0, 0, 0)
        `);

        await createBtsRouteTraffic(connection);

        assert.deepEqual(await readRows("SELECT * FROM bts_route_traffic"), []);
    });

    test("leaves the FAA code empty for an airport outside the FAA list", async () => {
        // SAW is Istanbul at BTS. At the FAA it is Marquette, which BTS calls MQT.
        await connection.run(`--sql
            INSERT INTO raw_bts_traffic VALUES
                (2026, 8, 'MQT', 'SAW', 'Istanbul, Turkey', 'XX', 'L', 5000, 1, 200, 100)
        `);

        await createBtsRouteTraffic(connection);

        const rows = await readRows(`--sql
            SELECT origin_bts_code, origin_faa_code, dest_bts_code, dest_faa_code
            FROM bts_route_traffic
        `);
        assert.deepEqual(rows, [
            {
                origin_bts_code: "MQT",
                origin_faa_code: "SAW",
                dest_bts_code: "SAW",
                dest_faa_code: null
            }
        ]);
    });
});
