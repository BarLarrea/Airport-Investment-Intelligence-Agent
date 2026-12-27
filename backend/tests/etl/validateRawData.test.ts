import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { DuckDBInstance, type DuckDBConnection } from "@duckdb/node-api";
import { businessConfig } from "../../src/config/businessConfig.js";
import { validateRawData } from "../../src/etl/validateRawData.js";

describe("validateRawData", () => {
    let connection: DuckDBConnection;

    // Every test starts with a new in-memory database that holds valid data:
    // two airports in each airport list, and one flight row for each configured year.
    beforeEach(async () => {
        const database = await DuckDBInstance.create(":memory:");
        connection = await database.connect();

        await connection.run("CREATE TABLE raw_faa_airports (ARPT_ID VARCHAR)");
        await connection.run(
            "INSERT INTO raw_faa_airports VALUES ('SFO'), ('LAX')"
        );

        await connection.run("CREATE TABLE raw_bts_airports (AIRPORT VARCHAR)");
        await connection.run(
            "INSERT INTO raw_bts_airports VALUES ('SFO'), ('LAX')"
        );

        await connection.run(`--sql
            CREATE TABLE raw_bts_traffic (
                FILE_YEAR INTEGER,
                YEAR INTEGER,
                MONTH INTEGER,
                ORIGIN VARCHAR,
                DEST VARCHAR,
                DEPARTURES_PERFORMED DOUBLE,
                SEATS DOUBLE,
                PASSENGERS DOUBLE,
                DISTANCE DOUBLE
            )`);
        for (const year of businessConfig.trafficYears) {
            await connection.run(
                `INSERT INTO raw_bts_traffic VALUES (${year}, ${year}, 8, 'SFO', 'LAX', 10, 1500, 1200, 337)`
            );
        }
    });

    test("accepts valid data", async () => {
        await validateRawData(connection);
    });

    test("reports all the problems in one error", async () => {
        await connection.run("INSERT INTO raw_faa_airports VALUES ('SFO')");
        await connection.run(
            "UPDATE raw_bts_traffic SET MONTH = 13 WHERE YEAR = 2025"
        );

        await assert.rejects(validateRawData(connection), (err: Error) => {
            assert.match(
                err.message,
                /airport codes that appear more than once: 1/
            );
            assert.match(
                err.message,
                /rows without a month between 1 and 12: 1/
            );
            return true;
        });
    });

    test("reports an empty airport list", async () => {
        await connection.run("DELETE FROM raw_bts_airports");

        await assert.rejects(
            validateRawData(connection),
            /raw_bts_airports: the table is empty/
        );
    });

    test("reports a year that has no rows", async () => {
        await connection.run("DELETE FROM raw_bts_traffic WHERE FILE_YEAR = 2025");

        await assert.rejects(validateRawData(connection), /no rows for 2025/);
    });
});
