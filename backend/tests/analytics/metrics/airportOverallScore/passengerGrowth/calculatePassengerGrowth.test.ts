import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { DuckDBInstance, type DuckDBConnection } from "@duckdb/node-api";
import { setConnection } from "../../../../../src/database/connection.js";
import { calculatePassengerGrowth } from "../../../../../src/analytics/metrics/airportOverallScore/passengerGrowth/calculatePassengerGrowth.js";

describe("calculatePassengerGrowth", () => {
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
                service_class VARCHAR,
                departures INTEGER,
                seats INTEGER,
                passengers INTEGER
            )
        `);
    });

    /** Adds one month of scheduled flights from SFO to BOS. Any column can be replaced. */
    async function addMonth(yearMonth: string, passengers: number, changes = {}) {
        const [year, month] = yearMonth.split("-");
        const row = {
            year: Number(year),
            month: Number(month),
            origin_bts_code: "SFO",
            origin_faa_code: "SFO",
            dest_bts_code: "BOS",
            service_class: "F",
            departures: 10,
            seats: 2000,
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

    test("compares passengers, seats and flights with the year before", async () => {
        await addMonth("2025-08", 1000, { seats: 2000, departures: 10 });
        await addMonth("2026-08", 1200, { seats: 2200, departures: 9 });

        const { airports } = await calculatePassengerGrowth();
        assert.deepEqual(airports, [
            {
                faaCode: "SFO",
                score: 90,
                passengers: { previousYear: 1000, latestYear: 1200, growthPercent: 20 },
                seats: { previousYear: 2000, latestYear: 2200, growthPercent: 10 },
                flights: { previousYear: 10, latestYear: 9, growthPercent: -10 }
            }
        ]);
    });

    // Each line: passengers in the latest year, after 1,000 in the previous year, and the score.
    const scoreCases = [
        { latest: 0, score: 0 },
        { latest: 700, score: 0 },
        { latest: 750, score: 0 },
        { latest: 900, score: 30 },
        { latest: 1000, score: 50 },
        { latest: 1010, score: 52 },
        { latest: 1100, score: 70 },
        { latest: 1250, score: 100 },
        { latest: 1500, score: 100 }
    ];
    for (const { latest, score } of scoreCases) {
        test(`gives a change from 1000 to ${latest} passengers a score of ${score}`, async () => {
            await addMonth("2025-08", 1000);
            await addMonth("2026-08", latest);

            const { airports } = await calculatePassengerGrowth();
            assert.equal(airports[0]?.score, score);
        });
    }

    test("returns the two periods, one year apart", async () => {
        const growth = await calculatePassengerGrowth();
        assert.deepEqual(growth.latestPeriod, { from: "2025-10", to: "2026-09" });
        assert.deepEqual(growth.previousPeriod, { from: "2024-10", to: "2025-09" });
        assert.deepEqual(growth.airports, []);
    });

    test("puts every month in the right year, and ignores the months outside both", async () => {
        await addMonth("2024-09", 9000);
        await addMonth("2024-10", 100);
        await addMonth("2025-09", 100);
        await addMonth("2025-10", 150);
        await addMonth("2026-09", 150);
        await addMonth("2026-10", 9000);

        const { airports } = await calculatePassengerGrowth();
        assert.deepEqual(airports[0]?.passengers, {
            previousYear: 200,
            latestYear: 300,
            growthPercent: 50
        });
    });

    test("adds up all the routes of an airport", async () => {
        await addMonth("2025-08", 1000);
        await addMonth("2026-08", 600, { dest_bts_code: "BOS" });
        await addMonth("2026-08", 500, { dest_bts_code: "JFK" });

        const { airports } = await calculatePassengerGrowth();
        assert.equal(airports[0]?.passengers.latestYear, 1100);
        assert.equal(airports[0]?.passengers.growthPercent, 10);
    });

    test("joins the BTS codes of an airport that changed its code", async () => {
        await addMonth("2025-08", 1000, { origin_bts_code: "OLD" });
        await addMonth("2026-08", 1100, { origin_bts_code: "NEW" });

        const { airports } = await calculatePassengerGrowth();
        assert.equal(airports.length, 1);
        assert.equal(airports[0]?.passengers.growthPercent, 10);
    });

    test("ignores rows that are not a scheduled passenger route", async () => {
        await addMonth("2025-08", 1000);
        await addMonth("2026-08", 1100);
        await addMonth("2026-08", 5000, { service_class: "L" });
        await addMonth("2026-08", 5000, { dest_bts_code: "SFO" });
        await addMonth("2026-08", 5000, { origin_faa_code: null });
        await addMonth("2026-08", 5000, { seats: 0 });

        const { airports } = await calculatePassengerGrowth();
        assert.equal(airports.length, 1);
        assert.equal(airports[0]?.passengers.growthPercent, 10);
    });

    test("gives no percentage to an airport without a previous year", async () => {
        await addMonth("2026-08", 1000);

        const { airports } = await calculatePassengerGrowth();
        assert.deepEqual(airports[0]?.passengers, {
            previousYear: 0,
            latestYear: 1000,
            growthPercent: null
        });
        assert.equal(airports[0]?.score, null);
    });

    test("gives an airport that lost all its flights a decline of 100%", async () => {
        await addMonth("2025-08", 1000);

        const { airports } = await calculatePassengerGrowth();
        assert.equal(airports[0]?.passengers.latestYear, 0);
        assert.equal(airports[0]?.passengers.growthPercent, -100);
    });

    test("orders by growth, then by code, with missing growth last", async () => {
        const airportYears = [
            { code: "NEW", previous: 0, latest: 1000 },
            { code: "BBB", previous: 1000, latest: 1100 },
            { code: "OUT", previous: 1000, latest: 0 },
            { code: "AAA", previous: 1000, latest: 1100 },
            { code: "TOP", previous: 1000, latest: 1500 }
        ];
        for (const { code, previous, latest } of airportYears) {
            const origin = { origin_bts_code: code, origin_faa_code: code };
            if (previous > 0) await addMonth("2025-08", previous, origin);
            if (latest > 0) await addMonth("2026-08", latest, origin);
        }

        const { airports } = await calculatePassengerGrowth();
        const codes = airports.map((airport) => airport.faaCode);
        assert.deepEqual(codes, ["TOP", "AAA", "BBB", "OUT", "NEW"]);
    });
});
