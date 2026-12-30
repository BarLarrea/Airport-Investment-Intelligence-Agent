import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { DuckDBInstance, type DuckDBConnection } from "@duckdb/node-api";
import { businessConfig } from "../../../../src/config/businessConfig.js";
import { setConnection } from "../../../../src/database/connection.js";
import { calculateOverallScoreFromTables } from "../../../calculateOverallScoreFromTables.js";

describe("calculateOverallScore", () => {
    let connection: DuckDBConnection;

    // Every test starts with the two clean tables that the three scores read, both empty.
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
                service_class VARCHAR,
                departures INTEGER,
                seats INTEGER,
                passengers INTEGER
            )
        `);
        await connection.run(`--sql
            CREATE TABLE bts_flights (
                flight_date DATE,
                origin_faa_code VARCHAR,
                dest_faa_code VARCHAR,
                scheduled_departure_time TIME,
                scheduled_arrival_time TIME,
                taxi_out_minutes INTEGER,
                taxi_in_minutes INTEGER,
                arrival_delay_minutes INTEGER,
                air_system_delay_minutes INTEGER,
                is_cancelled BOOLEAN,
                is_diverted BOOLEAN
            )
        `);
    });

    /** Adds one month of scheduled flights with 1,000 seats. */
    async function addTraffic(faaCode: string, year: number, passengers: number) {
        await connection.run(
            `INSERT INTO bts_route_traffic
             VALUES ($year, 8, $faaCode, $faaCode, 'XXX', 'XXX', 'F', 10, 1000, $passengers)`,
            { year, faaCode, passengers }
        );
    }

    /** Adds one departure and one arrival without lost taxi time. The arrival has the given NAS delay. */
    async function addFlights(faaCode: string, nasDelay: number) {
        await connection.run(
            `INSERT INTO bts_flights VALUES
             ('2026-08-15', $faaCode, 'XXX', '08:30', '10:00', 10, 5, 0, NULL, false, false),
             ('2026-08-15', 'XXX', $faaCode, '08:30', '10:00', 10, 5, 60, $nasDelay, false, false)`,
            { faaCode, nasDelay }
        );
    }

    /** Adds an airport that has all three scores. Only the NAS delay changes between airports. */
    async function addAirport(faaCode: string, nasDelay: number) {
        await addTraffic(faaCode, 2025, 800);
        await addTraffic(faaCode, 2026, 800);
        await addFlights(faaCode, nasDelay);
    }

    test("combines the three scores by their weights", async () => {
        await addTraffic("SFO", 2025, 1000);
        await addTraffic("SFO", 2026, 800);
        await addFlights("SFO", 15);

        const { airports } = await calculateOverallScoreFromTables();
        assert.equal(airports.length, 1);
        const [airport] = airports;
        assert.equal(airport?.faaCode, "SFO");
        assert.equal(airport?.passengers, 800);
        assert.deepEqual(airport?.missingData, []);
        // Saturation: 0.7 * 80% occupancy. Pressure: 0.3 * a full NAS part. Growth: 50 - 2 * 20.
        assertClose(airport?.scoreParts.saturation, 56);
        assertClose(airport?.scoreParts.operationalPressure, 30);
        assertClose(airport?.scoreParts.passengerGrowth, 10);
        // 0.6 * 56 + 0.25 * 30 + 0.15 * 10
        assertClose(airport?.score, 42.6);
    });

    test("uses weights that add up to 1", () => {
        const { weights } = businessConfig.overallScore;
        assertClose(
            weights.saturation + weights.operationalPressure + weights.passengerGrowth,
            1
        );
    });

    test("gives no score to an airport without on-time flights, but keeps its other scores", async () => {
        await addTraffic("HVN", 2025, 800);
        await addTraffic("HVN", 2026, 800);

        const { airports } = await calculateOverallScoreFromTables();
        assert.equal(airports[0]?.score, null);
        assert.equal(airports[0]?.scoreParts.operationalPressure, null);
        assertClose(airports[0]?.scoreParts.saturation, 56);
        assertClose(airports[0]?.scoreParts.passengerGrowth, 50);
        assert.equal(airports[0]?.missingData.length, 1);
        assert.match(airports[0]?.missingData[0] ?? "", /operational pressure is unknown/);
    });

    test("gives no score to an airport without passengers in the previous year", async () => {
        await addTraffic("NEW", 2026, 800);
        await addFlights("NEW", 0);

        const { airports } = await calculateOverallScoreFromTables();
        assert.equal(airports[0]?.score, null);
        assert.equal(airports[0]?.scoreParts.passengerGrowth, null);
        assert.equal(airports[0]?.scoreParts.operationalPressure, 0);
        assert.equal(airports[0]?.missingData.length, 1);
        assert.match(airports[0]?.missingData[0] ?? "", /passenger growth is unknown/);
    });

    test("gives both reasons when two scores are missing", async () => {
        await addTraffic("NEW", 2026, 800);

        const { airports } = await calculateOverallScoreFromTables();
        assert.equal(airports[0]?.score, null);
        assert.equal(airports[0]?.missingData.length, 2);
    });

    test("leaves out an airport without passenger flights in the latest year", async () => {
        await addTraffic("OLD", 2025, 800);

        const { airports } = await calculateOverallScoreFromTables();
        assert.deepEqual(airports, []);
    });

    test("orders by score, then by code, with missing scores last", async () => {
        await addTraffic("AAA", 2026, 1000);
        await addAirport("CCC", 5);
        await addAirport("BBB", 5);
        await addAirport("TOP", 15);

        const { airports } = await calculateOverallScoreFromTables();
        const codes = airports.map((airport) => airport.faaCode);
        assert.deepEqual(codes, ["TOP", "BBB", "CCC", "AAA"]);
    });

    test("returns the period of the data", async () => {
        const { period } = await calculateOverallScoreFromTables();
        assert.deepEqual(period, { from: "2025-10", to: "2026-09" });
    });

    /** Compares decimal numbers without the tiny errors of computer arithmetic. */
    function assertClose(actual: number | null | undefined, expected: number) {
        assert.ok(
            typeof actual === "number" && Math.abs(actual - expected) < 0.0001,
            `expected ${expected}, got ${actual}`
        );
    }
});
