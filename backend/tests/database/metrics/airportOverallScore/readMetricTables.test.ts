import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { DuckDBInstance, type DuckDBConnection } from "@duckdb/node-api";
import { materializeMetrics } from "../../../../src/analytics/materialization/materializeMetrics.js";
import { calculateOverallScore } from "../../../../src/analytics/metrics/airportOverallScore/calculateOverallScore.js";
import { calculateOperationalPressure } from "../../../../src/analytics/metrics/airportOverallScore/operationalPressure/calculateOperationalPressure.js";
import { calculatePassengerGrowth } from "../../../../src/analytics/metrics/airportOverallScore/passengerGrowth/calculatePassengerGrowth.js";
import { calculateSaturation } from "../../../../src/analytics/metrics/airportOverallScore/saturation/calculateSaturation.js";
import { setConnection } from "../../../../src/database/connection.js";
import { readAirportOperationalPressure } from "../../../../src/database/metrics/airportOverallScore/readMetricTables/readAirportOperationalPressure.js";
import { readAirportOverallScores } from "../../../../src/database/metrics/airportOverallScore/readMetricTables/readAirportOverallScores.js";
import { readAirportPassengerGrowth } from "../../../../src/database/metrics/airportOverallScore/readMetricTables/readAirportPassengerGrowth.js";
import { readAirportSaturation } from "../../../../src/database/metrics/airportOverallScore/readMetricTables/readAirportSaturation.js";
import { createEmptyTables } from "../../../createEmptyTables.js";

const period = { from: "2025-10", to: "2026-09" };
const previousPeriod = { from: "2024-10", to: "2025-09" };

describe("readMetricTables", () => {
    let connection: DuckDBConnection;

    // Every test starts with the saved metrics of three airports. BOS has all the data, HVN has
    // no on-time flights, and NEW has no previous year and only arrivals in the on-time data.
    beforeEach(async () => {
        const database = await DuckDBInstance.create(":memory:");
        connection = await database.connect();
        setConnection(connection);
        await createEmptyTables(connection);

        await addTraffic("BOS", 2025, 700);
        await addTraffic("BOS", 2026, 870);
        await addTraffic("HVN", 2025, 900);
        await addTraffic("HVN", 2026, 800);
        await addTraffic("NEW", 2026, 910);
        await connection.run(`--sql
            INSERT INTO bts_flights VALUES
                ('2026-08-15', 'BOS', 'XXX', '08:30', '10:00', 10, 5, 0, NULL, false, false, NULL),
                ('2026-08-15', 'BOS', 'XXX', '09:30', '11:00', 17, 5, 0, NULL, false, false, NULL),
                ('2026-08-15', 'XXX', 'BOS', '08:30', '10:00', 10, 6, 60, 7, false, false, NULL),
                ('2026-08-15', 'XXX', 'NEW', '08:30', '10:00', 10, 6, 0, NULL, false, false, NULL)
        `);
        await materializeMetrics();
    });

    /** Adds one month of scheduled flights with 1,000 seats. */
    async function addTraffic(faaCode: string, year: number, passengers: number) {
        await connection.run(
            `INSERT INTO bts_route_traffic
             VALUES ($year, 8, $faaCode, $faaCode, 'XXX', 'XXX', 'F', 10, 1000, $passengers, 500)`,
            { year, faaCode, passengers }
        );
    }

    test("returns the same saturation as the calculation, in the same order", async () => {
        const airports = await calculateSaturation();
        const expected = airports.map((airport) => ({ ...airport, period }));
        assert.equal(expected.length, 3);
        assert.deepEqual(await readAirportSaturation(), expected);
    });

    test("returns the same operational pressure as the calculation, also when parts are missing", async () => {
        const { airports } = await calculateOperationalPressure();
        const expected = airports.map((airport) => ({ ...airport, period }));
        const withoutScore = expected.find((airport) => airport.faaCode === "NEW");
        assert.equal(withoutScore?.scoreParts, null);
        assert.equal(withoutScore?.excessTaxi.taxiOut, null);
        assert.deepEqual(await readAirportOperationalPressure(), expected);
    });

    test("returns the same passenger growth as the calculation, in the same order", async () => {
        const { airports } = await calculatePassengerGrowth();
        const expected = airports.map((airport) => ({
            ...airport,
            latestPeriod: period,
            previousPeriod
        }));
        assert.equal(expected.length, 3);
        assert.deepEqual(await readAirportPassengerGrowth(), expected);
    });

    test("returns the same overall scores as the calculation, with missing scores last", async () => {
        const { airports } = await calculateOverallScore();
        const expected = airports.map((airport) => ({ ...airport, period }));
        const saved = await readAirportOverallScores();
        assert.deepEqual(saved, expected);
        assert.equal(saved[0]?.faaCode, "BOS");
        assert.equal(saved[2]?.score, null);
    });

    test("returns one airport, or only some of them", async () => {
        const one = await readAirportOverallScores(["HVN"]);
        assert.deepEqual(one.map((airport) => airport.faaCode), ["HVN"]);

        const some = await readAirportSaturation(["HVN", "BOS"]);
        assert.deepEqual(some.map((airport) => airport.faaCode), ["BOS", "HVN"]);
    });

    test("leaves out codes that are not in the table", async () => {
        const airports = await readAirportPassengerGrowth(["BOS", "ZZZ"]);
        assert.deepEqual(airports.map((airport) => airport.faaCode), ["BOS"]);

        // HVN has no on-time flights, so it has no row in this table.
        assert.deepEqual(await readAirportOperationalPressure(["HVN"]), []);
    });

    test("returns nothing for an empty list, and not all the airports", async () => {
        assert.deepEqual(await readAirportOverallScores([]), []);
    });

    const readers = [
        { tableName: "airport_saturation", readTable: readAirportSaturation },
        { tableName: "airport_operational_pressure", readTable: readAirportOperationalPressure },
        { tableName: "airport_passenger_growth", readTable: readAirportPassengerGrowth },
        { tableName: "airport_overall_scores", readTable: readAirportOverallScores }
    ];
    for (const { tableName, readTable } of readers) {
        test(`explains how to create ${tableName} when it is missing`, async () => {
            await connection.run(`DROP TABLE ${tableName}`);

            const expectedError = {
                message: `The table ${tableName} is missing. To create it, run: npm run metrics`
            };
            await assert.rejects(readTable(), expectedError);
            await assert.rejects(readTable(["BOS"]), expectedError);
        });

        test(`explains how to fill ${tableName} when it is empty`, async () => {
            await connection.run(`DELETE FROM ${tableName}`);

            await assert.rejects(readTable(), {
                message: `The table ${tableName} is empty. To fill it, run: npm run metrics`
            });
        });
    }
});
