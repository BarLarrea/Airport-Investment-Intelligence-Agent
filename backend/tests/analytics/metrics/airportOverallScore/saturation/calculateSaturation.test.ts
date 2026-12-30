import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { DuckDBInstance, type DuckDBConnection } from "@duckdb/node-api";
import { businessConfig } from "../../../../../src/config/businessConfig.js";
import { setConnection } from "../../../../../src/database/connection.js";
import { calculateSaturation } from "../../../../../src/analytics/metrics/airportOverallScore/saturation/calculateSaturation.js";

describe("calculateSaturation", () => {
    let connection: DuckDBConnection;

    // Every test starts with an empty clean traffic table.
    beforeEach(async () => {
        const database = await DuckDBInstance.create(":memory:");
        connection = await database.connect();
        setConnection(connection);

        await connection.run(`--sql
            CREATE TABLE bts_route_traffic (
                year INTEGER,
                month INTEGER,
                origin_bts_code VARCHAR,
                origin_faa_code VARCHAR,
                dest_bts_code VARCHAR,
                dest_faa_code VARCHAR,
                carrier_code VARCHAR,
                service_class VARCHAR,
                departures INTEGER,
                seats INTEGER,
                passengers INTEGER
            )
        `);
    });

    /** Adds one month of scheduled flights from SFO to BOS. Any column can be replaced. */
    async function addMonth(yearMonth: string, seats: number, passengers: number, changes = {}) {
        const [year, month] = yearMonth.split("-");
        const row = {
            year: Number(year),
            month: Number(month),
            origin_bts_code: "SFO",
            origin_faa_code: "SFO",
            dest_bts_code: "BOS",
            dest_faa_code: "BOS",
            carrier_code: "UA",
            service_class: "F",
            departures: 10,
            seats,
            passengers,
            ...changes
        };
        const names = Object.keys(row);
        const placeholders = names.map((name) => `$${name}`);
        await connection.run(
            `INSERT INTO bts_route_traffic (${names.join(", ")}) VALUES (${placeholders.join(", ")})`,
            row
        );
    }

    /** Compares decimal numbers without the tiny errors of computer arithmetic. */
    function assertClose(actual: number | undefined, expected: number) {
        assert.ok(
            actual !== undefined && Math.abs(actual - expected) < 0.0001,
            `expected ${expected}, got ${actual}`
        );
    }

    test("scores a seasonal route by its active months, with persistence out of 12", async () => {
        for (const yearMonth of ["2026-05", "2026-06", "2026-07", "2026-08"]) {
            await addMonth(yearMonth, 1000, 950);
        }

        const [airport] = await calculateSaturation();
        assert.equal(airport?.faaCode, "SFO");
        assert.equal(airport?.routeCount, 1);
        assert.equal(airport?.seats, 4000);
        assert.equal(airport?.passengers, 3800);
        assertClose(airport?.occupancy, 95);
        assertClose(airport?.intensity, 56.25);
        assertClose(airport?.persistence, 33.3333);
        assertClose(airport?.score, 82.2292);
    });

    // Each line: passengers out of 1,000 seats, the intensity, and whether the month is saturated.
    const occupancyCases = [
        { passengers: 0, intensity: 0, isSaturated: false },
        { passengers: 800, intensity: 0, isSaturated: false },
        { passengers: 849, intensity: 6.0025, isSaturated: false },
        { passengers: 850, intensity: 6.25, isSaturated: true },
        { passengers: 900, intensity: 25, isSaturated: true },
        { passengers: 950, intensity: 56.25, isSaturated: true },
        { passengers: 1000, intensity: 100, isSaturated: true }
    ];
    for (const { passengers, intensity, isSaturated } of occupancyCases) {
        test(`gives ${passengers / 10}% occupancy an intensity of ${intensity}`, async () => {
            await addMonth("2026-08", 1000, passengers);

            const [airport] = await calculateSaturation();
            assertClose(airport?.intensity, intensity);
            assertClose(airport?.persistence, isSaturated ? 100 / 12 : 0);
        });
    }

    test("weights the months by their seats", async () => {
        await addMonth("2026-07", 3000, 3000);
        await addMonth("2026-08", 1000, 600);

        const [airport] = await calculateSaturation();
        assertClose(airport?.occupancy, 90);
        assertClose(airport?.intensity, 75);
    });

    test("weights the routes by their seats", async () => {
        await addMonth("2026-08", 900, 720, { dest_bts_code: "BOS", dest_faa_code: "BOS" });
        await addMonth("2026-08", 100, 100, { dest_bts_code: "JFK", dest_faa_code: "JFK" });

        const [airport] = await calculateSaturation();
        assert.equal(airport?.routeCount, 2);
        assertClose(airport?.occupancy, 82);
        assertClose(airport?.intensity, 10);
        assertClose(airport?.persistence, 100 / 12 / 10);
    });

    test("gives an airport that is full all year the highest score, 100", async () => {
        for (const yearMonth of businessConfig.saturation.months) {
            await addMonth(yearMonth, 1000, 1000);
        }

        const [airport] = await calculateSaturation();
        assertClose(airport?.score, 100);
    });

    test("does not go above 100 when there are more passengers than seats", async () => {
        await addMonth("2026-08", 48, 50);

        const [airport] = await calculateSaturation();
        assertClose(airport?.occupancy, 100);
        assertClose(airport?.intensity, 100);
    });

    test("joins the carriers of a route before calculating the occupancy", async () => {
        await addMonth("2026-08", 1000, 1000, { carrier_code: "UA" });
        await addMonth("2026-08", 1000, 700, { carrier_code: "B6" });

        const [airport] = await calculateSaturation();
        assert.equal(airport?.routeCount, 1);
        assertClose(airport?.intensity, 6.25);
    });

    test("keeps one route for a destination whose BTS code changed", async () => {
        await addMonth("2026-07", 1000, 900, { dest_bts_code: "PBI", dest_faa_code: "DJT" });
        await addMonth("2026-08", 1000, 900, { dest_bts_code: "DJT", dest_faa_code: "DJT" });

        const [airport] = await calculateSaturation();
        assert.equal(airport?.routeCount, 1);
        assertClose(airport?.persistence, 200 / 12);
    });

    test("includes a destination abroad, which has no FAA code", async () => {
        await addMonth("2026-08", 1000, 900, { dest_bts_code: "LHR", dest_faa_code: null });

        const airports = await calculateSaturation();
        assert.equal(airports.length, 1);
    });

    test("leaves out everything that is not a scheduled passenger route in the 12 months", async () => {
        await addMonth("2025-09", 1000, 900);
        await addMonth("2026-10", 1000, 900);
        await addMonth("2026-08", 1000, 900, { service_class: "L" });
        await addMonth("2026-08", 1000, 900, { service_class: "G" });
        await addMonth("2026-08", 1000, 0, { dest_bts_code: "SFO", dest_faa_code: "SFO" });
        await addMonth("2026-08", 0, 0);
        await addMonth("2026-08", 1000, 900, { origin_bts_code: "LHR", origin_faa_code: null });

        assert.deepEqual(await calculateSaturation(), []);
    });

    test("returns all the airports, from the highest score to the lowest", async () => {
        await addMonth("2026-08", 1000, 700, { origin_bts_code: "ANC", origin_faa_code: "ANC" });
        await addMonth("2026-08", 1000, 900);

        const airports = await calculateSaturation();
        const codes = airports.map((airport) => airport.faaCode);
        assert.deepEqual(codes, ["SFO", "ANC"]);
    });
});
