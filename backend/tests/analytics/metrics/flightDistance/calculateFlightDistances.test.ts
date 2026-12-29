import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { DuckDBInstance, type DuckDBConnection } from "@duckdb/node-api";
import { setConnection } from "../../../../src/database/connection.js";
import { calculateFlightDistances } from "../../../../src/analytics/metrics/flightDistance/calculateFlightDistances.js";
import { createEmptyTables } from "../../../createEmptyTables.js";

describe("calculateFlightDistances", () => {
    const limits = { shortUpToMiles: 900, mediumUpToMiles: 2500 };
    let connection: DuckDBConnection;

    beforeEach(async () => {
        const database = await DuckDBInstance.create(":memory:");
        connection = await database.connect();
        setConnection(connection);
        await createEmptyTables(connection);
    });

    /** Adds one row of flights out of ANC in August 2026. Any column can be replaced. */
    async function addFlights(distance: number, departures: number, changes = {}) {
        const row = {
            year: 2026,
            month: 8,
            origin_bts_code: "ANC",
            origin_faa_code: "ANC",
            dest_bts_code: "XXX",
            service_class: "F",
            departures,
            distance_miles: distance,
            ...changes
        };
        const names = Object.keys(row);
        const placeholders = names.map((name) => `$${name}`);
        await connection.run(
            `INSERT INTO bts_route_traffic (${names.join(", ")}) VALUES (${placeholders.join(", ")})`,
            row
        );
    }

    test("counts flights and not rows, for each kind of flight", async () => {
        await addFlights(500, 20);
        await addFlights(1500, 10);
        await addFlights(3000, 10);
        await addFlights(3500, 40, { service_class: "G" });
        await addFlights(3500, 10, { service_class: "P" });
        // Charter flights are counted only with all the flights.
        await addFlights(500, 10, { service_class: "L" });

        const { period, airports } = await calculateFlightDistances(limits);
        assert.deepEqual(period, { from: "2025-10", to: "2026-09" });
        assert.deepEqual(airports, [
            {
                faaCode: "ANC",
                allFlights: {
                    totalFlights: 100,
                    short: { flights: 30, percent: 30 },
                    medium: { flights: 10, percent: 10 },
                    long: { flights: 60, percent: 60 }
                },
                scheduledPassengerFlights: {
                    totalFlights: 40,
                    short: { flights: 20, percent: 50 },
                    medium: { flights: 10, percent: 25 },
                    long: { flights: 10, percent: 25 }
                },
                cargoFlights: {
                    totalFlights: 50,
                    short: { flights: 0, percent: 0 },
                    medium: { flights: 0, percent: 0 },
                    long: { flights: 50, percent: 100 }
                }
            }
        ]);
    });

    test("puts a flight exactly on a limit in the shorter group", async () => {
        await addFlights(900, 1);
        await addFlights(901, 1);
        await addFlights(2500, 1);
        await addFlights(2501, 1);

        const { airports } = await calculateFlightDistances(limits);
        assert.equal(airports[0]?.allFlights.short.flights, 1);
        assert.equal(airports[0]?.allFlights.medium.flights, 2);
        assert.equal(airports[0]?.allFlights.long.flights, 1);
    });

    test("leaves out other months, and flights that land where they took off", async () => {
        await addFlights(3000, 10);
        await addFlights(500, 10, { year: 2025 });
        await addFlights(0, 10, { dest_bts_code: "ANC" });

        const { airports } = await calculateFlightDistances(limits);
        assert.equal(airports[0]?.allFlights.totalFlights, 10);
    });

    test("returns null, and not zero percent, when there are no flights of a kind", async () => {
        await addFlights(500, 10);

        const { airports } = await calculateFlightDistances(limits);
        assert.equal(airports[0]?.scheduledPassengerFlights.long.percent, 0);
        assert.equal(airports[0]?.cargoFlights.long.percent, null);
    });
});
