import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { DuckDBInstance, type DuckDBConnection } from "@duckdb/node-api";
import { materializeMetrics } from "../../../src/analytics/materialization/materializeMetrics.js";
import { setConnection } from "../../../src/database/connection.js";
import { findExpansionCandidates } from "../../../src/analytics/services/findExpansionCandidates.js";
import { createEmptyTables } from "../../createEmptyTables.js";

describe("findExpansionCandidates", () => {
    let connection: DuckDBConnection;

    // Every test starts with the three clean tables that the metrics are calculated from, all empty.
    beforeEach(async () => {
        const database = await DuckDBInstance.create(":memory:");
        connection = await database.connect();
        setConnection(connection);
        await createEmptyTables(connection);
    });

    /**
     * Adds an airport with flights that are 80% full and no growth. A higher NAS delay
     * gives a higher score. Without a NAS delay it has no on-time flights, so no score.
     */
    async function addAirport(
        faaCode: string,
        state: string,
        nasDelay: number | null,
        passengers = 200_000
    ) {
        await connection.run(
            "INSERT INTO faa_airports VALUES ($faaCode, $name, $city, $state)",
            { faaCode, name: `${faaCode} INTL`, city: `${faaCode} CITY`, state }
        );
        for (const year of [2025, 2026]) {
            await connection.run(
                `INSERT INTO bts_route_traffic
                 VALUES ($year, 8, $faaCode, $faaCode, 'XXX', 'XXX', 'F', 1000, $seats, $passengers, 500)`,
                { year, faaCode, seats: passengers / 0.8, passengers }
            );
        }
        if (nasDelay !== null) {
            await connection.run(
                `INSERT INTO bts_flights VALUES
                 ('2026-08-15', $faaCode, 'XXX', '08:30', '10:00', 10, 5, 0, NULL, false, false, NULL),
                 ('2026-08-15', 'XXX', $faaCode, '08:30', '10:00', 10, 5, 60, $nasDelay, false, false, NULL)`,
                { faaCode, nasDelay }
            );
        }
    }

    test("adds the details of the airport to its rounded scores", async () => {
        await addAirport("BOS", "MA", 10);
        await materializeMetrics();

        const result = await findExpansionCandidates();
        // Pressure: 0.3 * 10 / 15 of 100. Overall: 0.6 * 56 + 0.25 * 20 + 0.15 * 50.
        assert.deepEqual(result.candidates, [
            {
                faaCode: "BOS",
                name: "BOS INTL",
                city: "BOS CITY",
                state: "MA",
                score: 46.1,
                scoreParts: { saturation: 56, operationalPressure: 20, passengerGrowth: 50 },
                percentiles: { overall: 0, saturation: 0, operationalPressure: 0, passengerGrowth: 0 },
                nationalRank: 1,
                missingData: [],
                passengers: 200_000,
                size: { group: "large", shareOfPassengers: 100, rankInGroup: 1, airportsInGroup: 1 }
            }
        ]);
        assert.deepEqual(result.period, { from: "2025-10", to: "2026-09" });
    });

    test("keeps only the requested states, with the rank in the whole country", async () => {
        await addAirport("SFO", "CA", 15);
        await addAirport("BOS", "MA", 10);
        await addAirport("LAX", "CA", 5);
        await addAirport("BDL", "CT", 0);
        await materializeMetrics();

        const result = await findExpansionCandidates({ states: ["MA", "CT"] });
        const ranks = result.candidates.map(({ faaCode, nationalRank }) => ({ faaCode, nationalRank }));
        assert.deepEqual(ranks, [
            { faaCode: "BOS", nationalRank: 2 },
            { faaCode: "BDL", nationalRank: 4 }
        ]);
    });

    test("compares each score with the ranked airports of the whole country", async () => {
        await addAirport("SFO", "CA", 15);
        await addAirport("BOS", "MA", 10);
        await addAirport("LAX", "CA", 5);
        await addAirport("BDL", "CT", 0);
        // Has no score, so it is not one of the airports that the others are compared with.
        await addAirport("HVN", "CT", null);
        await materializeMetrics();

        const result = await findExpansionCandidates({ states: ["MA", "CT"] });
        // Only LAX and BDL have less pressure than BOS. The other scores are equal in all the airports.
        assert.deepEqual(result.candidates[0]?.percentiles, {
            overall: 50,
            saturation: 0,
            operationalPressure: 50,
            passengerGrowth: 0
        });
        assert.equal(result.unrankedAirports[0]?.percentiles.overall, null);
        assert.equal(result.unrankedAirports[0]?.percentiles.operationalPressure, null);
    });

    test("gives the size group and the place in it, among the airports of the whole country", async () => {
        await addAirport("SFO", "CA", 15, 50_000_000);
        await addAirport("BOS", "MA", 10, 49_000_000);
        await addAirport("BGR", "ME", 12, 200_000);
        await addAirport("BTV", "VT", 5, 200_000);
        // Has no score, so it has a group but no place in it.
        await addAirport("HVN", "CT", null, 200_000);
        // Too small for the list, but its passengers are part of the total.
        await addAirport("TNY", "ME", 5, 80_000);
        await materializeMetrics();

        const result = await findExpansionCandidates({ states: ["MA", "VT", "CT"] });
        const sizes = result.candidates.map((airport) => airport.size);
        // Of 99,680,000 passengers.
        assert.deepEqual(sizes, [
            { group: "large", shareOfPassengers: 49.16, rankInGroup: 2, airportsInGroup: 2 },
            { group: "small", shareOfPassengers: 0.201, rankInGroup: 2, airportsInGroup: 2 }
        ]);
        assert.deepEqual(result.unrankedAirports[0]?.size, {
            group: "small",
            shareOfPassengers: 0.201,
            rankInGroup: null,
            airportsInGroup: 2
        });
        assert.deepEqual(result.sizeGroupLimits, { largeFrom: 1, mediumFrom: 0.25, smallFrom: 0.05 });
    });

    test("returns the strongest candidates up to the limit, and counts all the ranked ones", async () => {
        await addAirport("AAA", "CA", 5);
        await addAirport("BBB", "CA", 15);
        await addAirport("CCC", "CA", 10);
        // Not counted: one has no score, and the other is in a state that was not requested.
        await addAirport("DDD", "CA", null);
        await addAirport("BOS", "MA", 10);
        await materializeMetrics();

        const result = await findExpansionCandidates({ states: ["CA"], limit: 2 });
        assert.deepEqual(result.candidates.map((airport) => airport.faaCode), ["BBB", "CCC"]);
        assert.equal(result.rankedAirportCount, 3);
    });

    test("returns an airport without a score in its own list, with the reason", async () => {
        await addAirport("BOS", "MA", 10);
        await addAirport("HVN", "CT", null);
        await materializeMetrics();

        const result = await findExpansionCandidates();
        assert.deepEqual(result.candidates.map((airport) => airport.faaCode), ["BOS"]);
        assert.equal(result.unrankedAirports.length, 1);
        assert.equal(result.unrankedAirports[0]?.name, "HVN INTL");
        assert.equal(result.unrankedAirports[0]?.nationalRank, null);
        assert.equal(result.unrankedAirports[0]?.missingData.length, 1);
    });

    test("leaves out the airports under 100,000 passengers", async () => {
        await addAirport("BIG", "MA", 5, 100_000);
        await addAirport("TNY", "MA", 15, 99_996);
        await addAirport("TNX", "MA", null, 8_000);
        await materializeMetrics();

        const result = await findExpansionCandidates();
        assert.deepEqual(result.candidates.map((airport) => airport.faaCode), ["BIG"]);
        assert.equal(result.candidates[0]?.nationalRank, 1);
        assert.deepEqual(result.unrankedAirports, []);
    });

    test("returns empty lists for a state without airports", async () => {
        await addAirport("BOS", "MA", 10);
        await materializeMetrics();

        const result = await findExpansionCandidates({ states: ["DE"] });
        assert.deepEqual(result.candidates, []);
        assert.equal(result.rankedAirportCount, 0);
        assert.deepEqual(result.unrankedAirports, []);
    });

    test("returns the period of the saved scores", async () => {
        await addAirport("BOS", "MA", 10);
        await materializeMetrics();
        await connection.run(
            "UPDATE airport_overall_scores SET period_from = '2024-10', period_to = '2025-09'"
        );

        const result = await findExpansionCandidates();
        assert.deepEqual(result.period, { from: "2024-10", to: "2025-09" });
    });

    test("fails when the metrics were not saved, and does not calculate them", async () => {
        await addAirport("BOS", "MA", 10);

        await assert.rejects(findExpansionCandidates(), /npm run metrics/);
    });
});
