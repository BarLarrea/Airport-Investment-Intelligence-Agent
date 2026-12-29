import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { DuckDBInstance, type DuckDBConnection } from "@duckdb/node-api";
import { setConnection } from "../../../../src/database/connection.js";
import { calculateCancellations } from "../../../../src/analytics/metrics/unmetDemand/calculateCancellations.js";
import { createEmptyTables } from "../../../createEmptyTables.js";

describe("calculateCancellations", () => {
    let connection: DuckDBConnection;

    beforeEach(async () => {
        const database = await DuckDBInstance.create(":memory:");
        connection = await database.connect();
        setConnection(connection);
        await createEmptyTables(connection);
    });

    /** Adds flights that land at the airport. A reason means that they were cancelled. */
    async function addArrivals(
        faaCode: string,
        count: number,
        reason: string | null = null,
        date = "2026-08-15"
    ) {
        for (let i = 0; i < count; i++) {
            await connection.run(
                `INSERT INTO bts_flights
                 (flight_date, origin_faa_code, dest_faa_code, is_cancelled, is_diverted, cancellation_reason)
                 VALUES ($date, 'XXX', $faaCode, $isCancelled, false, $reason)`,
                { date, faaCode, isCancelled: reason !== null, reason }
            );
        }
    }

    test("separates the cancellations caused by the aviation system", async () => {
        await addArrivals("SFO", 7);
        await addArrivals("SFO", 2, "weather");
        await addArrivals("SFO", 1, "air_system");

        const { airports } = await calculateCancellations();
        assert.deepEqual(airports.get("SFO"), {
            plannedArrivals: 10,
            cancelled: 3,
            cancelledPercent: 30,
            cancelledByAirSystem: 1,
            cancelledByAirSystemPercent: 10
        });
    });

    test("calculates the whole country from all the flights together", async () => {
        await addArrivals("SFO", 1, "air_system");
        await addArrivals("SFO", 1);
        await addArrivals("LAX", 8);

        const { national } = await calculateCancellations();
        // 1 of 10 flights, and not the average of 50% and 0%.
        assert.equal(national?.cancelledByAirSystemPercent, 10);
    });

    test("leaves out flights outside the 12 months", async () => {
        await addArrivals("SFO", 1, "air_system", "2025-09-30");
        await addArrivals("SFO", 1, "air_system", "2026-10-01");

        const { airports, national } = await calculateCancellations();
        assert.equal(airports.size, 0);
        assert.equal(national, null);
    });
});
