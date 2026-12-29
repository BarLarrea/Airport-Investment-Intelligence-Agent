import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { DuckDBInstance, type DuckDBConnection } from "@duckdb/node-api";
import { businessConfig } from "../../src/config/businessConfig.js";
import { validateRawData } from "../../src/etl/validateRawData.js";

describe("validateRawData", () => {
    let connection: DuckDBConnection;

    // Every test starts with a new in-memory database that holds valid data:
    // two airports in each airport list, one traffic row for each configured year
    // and for each month of the saturation score, one flight for each configured
    // on-time month, one fare for each configured year, and one runway closure.
    beforeEach(async () => {
        const database = await DuckDBInstance.create(":memory:");
        connection = await database.connect();

        await connection.run("CREATE TABLE raw_faa_airports (ARPT_ID VARCHAR)");
        await connection.run(
            "INSERT INTO raw_faa_airports VALUES ('SFO'), ('LAX')"
        );

        await connection.run(`--sql
            CREATE TABLE raw_faa_runway_closures (
                airport VARCHAR,
                start_date DATE,
                end_date DATE,
                impact VARCHAR,
                report_date DATE,
                source_url VARCHAR
            )`);
        await connection.run(
            "INSERT INTO raw_faa_runway_closures VALUES ('SFO', '2026-03-30', '2026-10-03', 'Y', '2026-07-01', 'https://faa.example/q3')"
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
                CLASS VARCHAR,
                DEPARTURES_PERFORMED DOUBLE,
                SEATS DOUBLE,
                PASSENGERS DOUBLE,
                DISTANCE DOUBLE
            )`);
        for (const year of businessConfig.trafficYears) {
            await connection.run(
                `INSERT INTO raw_bts_traffic VALUES (${year}, ${year}, 1, 'SFO', 'LAX', 'F', 10, 1500, 1200, 337)`
            );
        }
        for (const yearMonth of businessConfig.saturation.months) {
            const [year, month] = yearMonth.split("-");
            await connection.run(
                `INSERT INTO raw_bts_traffic VALUES (${year}, ${year}, ${Number(month)}, 'SFO', 'LAX', 'F', 10, 1500, 1200, 337)`
            );
        }

        await connection.run(`--sql
            CREATE TABLE raw_bts_on_time (
                FILE_MONTH VARCHAR,
                FL_DATE VARCHAR,
                ORIGIN VARCHAR,
                DEST VARCHAR,
                CRS_DEP_TIME VARCHAR,
                DUP VARCHAR
            )`);
        for (const yearMonth of businessConfig.onTimeMonths) {
            const [year, month] = yearMonth.split("-");
            const flightDate = `${Number(month)}/15/${year} 12:00:00 AM`;
            await connection.run(
                `INSERT INTO raw_bts_on_time VALUES ('${yearMonth}', '${flightDate}', 'SFO', 'LAX', '0830', 'N')`
            );
        }

        await connection.run(`--sql
            CREATE TABLE raw_dot_fares (
                year INTEGER,
                quarter INTEGER,
                airport_1 VARCHAR,
                airport_2 VARCHAR,
                nsmiles DOUBLE,
                passengers DOUBLE,
                fare DOUBLE
            )`);
        for (const year of businessConfig.trafficYears) {
            await connection.run(
                `INSERT INTO raw_dot_fares VALUES (${year}, 1, 'SFO', 'LAX', 337, 5000, 150)`
            );
        }
    });

    test("accepts valid data", async () => {
        await validateRawData(connection);
    });

    test("reports all the problems in one error", async () => {
        await connection.run("INSERT INTO raw_faa_airports VALUES ('SFO')");
        await connection.run(
            "UPDATE raw_bts_traffic SET MONTH = 13 WHERE YEAR = 2025 AND MONTH = 1"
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

    test("reports a month that has no scheduled passenger flights", async () => {
        await connection.run(
            "UPDATE raw_bts_traffic SET CLASS = 'G' WHERE YEAR = 2026 AND MONTH = 8"
        );

        await assert.rejects(
            validateRawData(connection),
            /no scheduled passenger flights for 2026-08/
        );
    });

    test("reports an on-time month that has no flights", async () => {
        await connection.run("DELETE FROM raw_bts_on_time WHERE FILE_MONTH = '2026-08'");

        await assert.rejects(validateRawData(connection), /no flights for 2026-08/);
    });

    test("reports invalid on-time flights", async () => {
        await connection.run(`--sql
            INSERT INTO raw_bts_on_time VALUES
                ('2026-08', '7/31/2026 12:00:00 AM', 'SFO', 'LAX', '0830', 'N'),
                ('2026-08', '8/1/2026 12:00:00 AM', 'SFO', NULL, '0830', 'N'),
                ('2026-08', '8/1/2026 12:00:00 AM', 'SFO', 'LAX', NULL, 'N'),
                ('2026-08', '8/1/2026 12:00:00 AM', 'SFO', 'LAX', '0830', 'Y')
        `);

        await assert.rejects(validateRawData(connection), (err: Error) => {
            assert.match(err.message, /date is not in the month of their file: 1/);
            assert.match(err.message, /raw_bts_on_time: flights without an origin or destination code: 1/);
            assert.match(err.message, /without a scheduled departure time: 1/);
            assert.match(err.message, /marks as duplicates: 1/);
            return true;
        });
    });

    test("reports invalid runway closures", async () => {
        await connection.run(`--sql
            INSERT INTO raw_faa_runway_closures VALUES
                ('XXX', '2026-04-01', '2026-05-01', 'Y', '2026-07-01', 'https://faa.example/q3'),
                ('SFO', '2026-05-01', '2026-04-01', 'Y', '2026-07-01', 'https://faa.example/q3'),
                ('SFO', '2026-04-01', '2026-05-01', 'G', '2026-07-01', 'https://faa.example/q3'),
                ('SFO', '2026-04-01', '2026-05-01', 'Y', '2026-07-01', NULL)
        `);

        await assert.rejects(validateRawData(connection), (err: Error) => {
            assert.match(err.message, /not in the FAA airport list: 1/);
            assert.match(err.message, /without two dates in the right order: 1/);
            assert.match(err.message, /with an unknown impact: 1/);
            assert.match(err.message, /without a report date and a link: 1/);
            return true;
        });
    });

    test("reports a year that has no fares", async () => {
        await connection.run("DELETE FROM raw_dot_fares WHERE year = 2025");

        await assert.rejects(validateRawData(connection), /no fares for 2025/);
    });

    test("reports invalid fares", async () => {
        await connection.run(`--sql
            INSERT INTO raw_dot_fares VALUES
                (2026, 5, 'SFO', 'BOS', 2704, 900, 330),
                (2026, 2, 'SFO', NULL, 2704, 900, 330),
                (2026, 2, 'SFO', 'JFK', 2586, 900, 0),
                (2026, 1, 'LAX', 'SFO', 337, 5000, 150)
        `);

        await assert.rejects(validateRawData(connection), (err: Error) => {
            assert.match(err.message, /without a quarter between 1 and 4: 1/);
            assert.match(err.message, /raw_dot_fares: rows without an airport code: 1/);
            assert.match(err.message, /without a positive fare, passenger count and distance: 1/);
            assert.match(err.message, /more than once in a quarter, in either order: 1/);
            return true;
        });
    });
});
