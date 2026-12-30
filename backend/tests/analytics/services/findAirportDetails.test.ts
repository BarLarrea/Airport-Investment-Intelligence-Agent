import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { DuckDBInstance, type DuckDBConnection } from "@duckdb/node-api";
import { materializeMetrics } from "../../../src/analytics/materialization/materializeMetrics.js";
import { setConnection } from "../../../src/database/connection.js";
import { findAirportDetails } from "../../../src/analytics/services/findAirportDetails.js";
import { createEmptyTables } from "../../createEmptyTables.js";

describe("findAirportDetails", () => {
    let connection: DuckDBConnection;

    beforeEach(async () => {
        const database = await DuckDBInstance.create(":memory:");
        connection = await database.connect();
        setConnection(connection);
        await createEmptyTables(connection);
    });

    async function addAirport(faaCode: string) {
        await connection.run(
            "INSERT INTO faa_airports VALUES ($faaCode, 'NAME', 'CITY', 'CA')",
            { faaCode }
        );
    }

    /** Adds one month of flights, all of them 80% full. */
    async function addTraffic(faaCode: string, year: number, passengers: number) {
        await connection.run(
            `INSERT INTO bts_route_traffic
             VALUES ($year, 8, $faaCode, $faaCode, 'XXX', 'XXX', 'F', 1000, $seats, $passengers, 500)`,
            { year, faaCode, seats: passengers / 0.8, passengers }
        );
    }

    /** Adds a flight that leaves and a flight that lands, at the same hour, with the same taxi time. */
    async function addFlights(faaCode: string, hour: string, taxiMinutes: number, nasDelay: number) {
        await connection.run(
            `INSERT INTO bts_flights VALUES
             ('2026-08-15', $faaCode, 'XXX', $time, '12:00', $taxiMinutes, 5, 0, NULL, false, false, NULL),
             ('2026-08-15', 'XXX', $faaCode, '12:00', $time, 5, $taxiMinutes, 60, $nasDelay, false, false, NULL)`,
            { faaCode, time: `${hour}:30`, taxiMinutes, nasDelay }
        );
    }

    test("collects the numbers of an airport", async () => {
        await addAirport("LAX");
        await addTraffic("LAX", 2025, 200_000);
        await addTraffic("LAX", 2026, 220_000);
        await addFlights("LAX", "08", 10, 6);
        await addFlights("LAX", "09", 16, 6);
        await materializeMetrics();

        const result = await findAirportDetails(["LAX"]);

        assert.deepEqual(result.period, { from: "2025-10", to: "2026-09" });
        assert.deepEqual(result.codesWithoutData, []);
        const [airport] = result.airports;
        assert.equal(airport?.name, "NAME");
        // The baseline of the taxi is 10 minutes, so half of the flights lose 6 minutes.
        assert.equal(airport?.operationalPressure?.excessTaxi.averageExcessMinutes, 3);
        assert.equal(airport?.operationalPressure?.nasDelay.minutesPerArrival, 6);
        // 0.7 * 20 for the taxi and 0.3 * 40 for the NAS delay.
        assert.equal(airport?.operationalPressure?.score, 26);
        assert.equal(airport?.passengerGrowth?.passengers.growthPercent, 10);
        assert.equal(airport?.saturation.occupancy, 80);
        // 0.6 * 56 + 0.25 * 26 + 0.15 * 70.
        assert.equal(airport?.score, 50.6);
        assert.equal(airport?.nationalRank, 1);
        assert.equal(airport?.size?.group, "large");

        // The period appears once in the result, and not again in every airport.
        assert.ok(airport);
        assert.equal("period" in airport, false);
        assert.equal("period" in airport.saturation, false);
        assert.equal("period" in airport.operationalPressure!, false);
        assert.equal("latestPeriod" in airport.passengerGrowth!, false);
        assert.equal("previousPeriod" in airport.passengerGrowth!, false);
    });

    test("returns the airports in the requested order, and the codes without data separately", async () => {
        for (const faaCode of ["LAX", "SNA"]) {
            await addAirport(faaCode);
            await addTraffic(faaCode, 2026, 200_000);
        }
        // In the airport list, but without flights.
        await addAirport("BFM");
        await materializeMetrics();

        const result = await findAirportDetails(["SNA", "ZZZ", "LAX", "BFM"]);
        assert.deepEqual(result.airports.map((airport) => airport.faaCode), ["SNA", "LAX"]);
        assert.deepEqual(result.codesWithoutData, ["ZZZ", "BFM"]);
    });

    test("returns an airport that is too small for the ranking, without a rank", async () => {
        await addAirport("DHN");
        await addTraffic("DHN", 2025, 40_000);
        await addTraffic("DHN", 2026, 44_000);
        await addFlights("DHN", "08", 10, 15);
        await materializeMetrics();

        const { airports } = await findAirportDetails(["DHN"]);
        assert.equal(airports[0]?.name, "NAME");
        assert.equal(airports[0]?.nationalRank, undefined);
        assert.equal(airports[0]?.operationalPressure?.score, 30);
        assert.equal(airports[0]?.passengerGrowth?.passengers.growthPercent, 10);
    });

    test("leaves out the operational pressure when there are no on-time flights", async () => {
        await addAirport("HVN");
        await addTraffic("HVN", 2025, 200_000);
        await addTraffic("HVN", 2026, 200_000);
        await materializeMetrics();

        const { airports } = await findAirportDetails(["HVN"]);
        assert.equal(airports[0]?.operationalPressure, null);
        assert.equal(airports[0]?.score, null);
        assert.equal(airports[0]?.saturation.score, 56);
    });
});
