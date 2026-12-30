import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { DuckDBInstance, type DuckDBConnection } from "@duckdb/node-api";
import { materializeMetrics } from "../../../src/analytics/materialization/materializeMetrics.js";
import { setConnection } from "../../../src/database/connection.js";
import { findUnmetDemand } from "../../../src/analytics/services/findUnmetDemand.js";
import { createEmptyTables } from "../../createEmptyTables.js";

describe("findUnmetDemand", () => {
    let connection: DuckDBConnection;

    // SFO and LAX have the same traffic: 1,000 flights on one route, 95% full.
    beforeEach(async () => {
        const database = await DuckDBInstance.create(":memory:");
        connection = await database.connect();
        setConnection(connection);
        await createEmptyTables(connection);

        for (const faaCode of ["SFO", "LAX"]) {
            await connection.run(
                "INSERT INTO faa_airports VALUES ($faaCode, 'NAME', 'CITY', 'CA')",
                { faaCode }
            );
            await connection.run(
                `INSERT INTO bts_route_traffic
                 VALUES (2026, 8, $faaCode, $faaCode, 'XXX', 'XXX', 'F', 1000, 200000, 190000, 500)`,
                { faaCode }
            );
        }
    });

    async function addArrival(faaCode: string, date: string, nasDelay: number) {
        await connection.run(
            `INSERT INTO bts_flights VALUES
             ($date, 'XXX', $faaCode, '12:00', '12:00', 5, 5, 60, $nasDelay, false, false, NULL)`,
            { date, faaCode, nasDelay }
        );
    }

    async function addClosure(
        faaCode: string,
        startDate: string,
        endDate: string,
        areDatesPlanned = false
    ) {
        await connection.run(
            `INSERT INTO faa_runway_closures VALUES
             ($faaCode, '1R/19L', $startDate, $endDate, 'moderate', $areDatesPlanned, 'https://faa.example')`,
            { faaCode, startDate, endDate, areDatesPlanned }
        );
    }

    test("compares the delay on the closure days, first and last included, with the other days", async () => {
        await addClosure("SFO", "2026-04-01", "2026-04-30");
        await addArrival("SFO", "2026-03-31", 4);
        await addArrival("SFO", "2026-04-01", 10);
        await addArrival("SFO", "2026-04-30", 20);
        await addArrival("SFO", "2026-05-01", 6);
        await materializeMetrics();

        const { airports, nationalAverages } = await findUnmetDemand(["SFO"]);
        assert.deepEqual(airports[0]?.nasDelayOnClosureDays, {
            minutesOnClosureDays: 15,
            minutesOnOtherDays: 5
        });
        assert.equal(airports[0]?.runwayClosures[0]?.startDate, "2026-04-01");
        assert.equal(airports[0]?.runwayClosures[0]?.canDatesChange, false);
        assert.equal(airports[0]?.operationalPressure?.nasDelayMinutesPerArrival, 10);
        assert.equal(nationalAverages.nasDelayMinutesPerArrival, 10);
    });

    test("compares the signs with the ranked airports", async () => {
        // An airport is ranked only when it has flights on time and passengers in the previous year.
        for (const faaCode of ["SFO", "LAX"]) {
            await connection.run(
                `INSERT INTO bts_route_traffic
                 VALUES (2025, 8, $faaCode, $faaCode, 'XXX', 'XXX', 'F', 1000, 200000, 190000, 500)`,
                { faaCode }
            );
            await connection.run(
                `INSERT INTO bts_flights VALUES
                 ('2026-08-15', $faaCode, 'XXX', '08:30', '10:00', 10, 5, 0, NULL, false, false, NULL)`,
                { faaCode }
            );
        }
        await addArrival("SFO", "2026-08-15", 15);
        await addArrival("LAX", "2026-08-15", 0);
        // SFO has a cancelled flight, and LAX has a route that is only half full.
        await connection.run(
            `INSERT INTO bts_flights
             (flight_date, origin_faa_code, dest_faa_code, is_cancelled, is_diverted, cancellation_reason)
             VALUES ('2026-08-15', 'XXX', 'SFO', true, false, 'air_system')`
        );
        await connection.run(
            `INSERT INTO bts_route_traffic
             VALUES (2026, 8, 'LAX', 'LAX', 'YYY', 'YYY', 'F', 1000, 200000, 100000, 500)`
        );
        await materializeMetrics();

        const { airports } = await findUnmetDemand(["SFO", "LAX"]);
        // SFO is higher than one of the two ranked airports, and LAX is higher than none.
        assert.deepEqual(airports[0]?.percentiles, {
            cancelledByAirSystem: 50,
            operationalPressure: 50,
            nearlyFullFlights: 50
        });
        assert.deepEqual(airports[1]?.percentiles, {
            cancelledByAirSystem: 0,
            operationalPressure: 0,
            nearlyFullFlights: 0
        });
    });

    test("returns a planned closure without a delay on its days", async () => {
        await addClosure("SFO", "2027-03-08", "2027-03-14", true);
        await addArrival("SFO", "2026-04-15", 10);
        await materializeMetrics();

        const { airports } = await findUnmetDemand(["SFO"]);
        assert.equal(airports[0]?.runwayClosures[0]?.startDate, "2027-03-08");
        assert.equal(airports[0]?.runwayClosures[0]?.canDatesChange, true);
        assert.deepEqual(airports[0]?.nasDelayOnClosureDays, {
            minutesOnClosureDays: null,
            minutesOnOtherDays: 10
        });
    });

    test("returns no closure for an airport that is not in the list", async () => {
        await addClosure("SFO", "2026-04-01", "2026-04-30");
        await addArrival("LAX", "2026-04-15", 10);
        await materializeMetrics();

        const { airports } = await findUnmetDemand(["LAX"]);
        assert.deepEqual(airports[0]?.runwayClosures, []);
        assert.equal(airports[0]?.nasDelayOnClosureDays, null);
    });

    test("returns the passenger sign also when there are no on-time flights", async () => {
        await materializeMetrics();

        const result = await findUnmetDemand(["SFO", "ZZZ"]);

        const [airport] = result.airports;
        assert.equal(airport?.cancellations, null);
        assert.equal(airport?.operationalPressure, null);
        assert.equal(airport?.nearlyFullFlights?.nearlyFullPercent, 100);
        assert.equal(result.nationalAverages.cancelledPercent, null);
        assert.deepEqual(result.codesWithoutData, ["ZZZ"]);
    });
});
