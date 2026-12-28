import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, test } from "node:test";
import { DuckDBInstance, type DuckDBConnection } from "@duckdb/node-api";
import { businessConfig } from "../../../src/config/businessConfig.js";
import { calculateOperationalPressure } from "../../../src/metrics/operationalPressure/calculateOperationalPressure.js";

describe("calculateOperationalPressure", () => {
    const settings = businessConfig.operationalPressure;
    const defaultPeakHourCount = settings.peakHourCount;
    let connection: DuckDBConnection;

    // Every test starts with an empty clean flights table.
    beforeEach(async () => {
        const database = await DuckDBInstance.create(":memory:");
        connection = await database.connect();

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

    afterEach(() => {
        settings.peakHourCount = defaultPeakHourCount;
    });

    /** Adds one flight from SFO to LAX that landed on time. Any column can be replaced. */
    async function addFlight(changes = {}) {
        const row = {
            flight_date: "2026-08-15",
            origin_faa_code: "SFO",
            dest_faa_code: "LAX",
            scheduled_departure_time: "08:30:00",
            scheduled_arrival_time: "10:00:00",
            taxi_out_minutes: 15,
            taxi_in_minutes: 5,
            arrival_delay_minutes: 0,
            air_system_delay_minutes: null,
            is_cancelled: false,
            is_diverted: false,
            ...changes
        };
        const names = Object.keys(row);
        const placeholders = names.map((name) => `$${name}`);
        await connection.run(
            `INSERT INTO bts_flights (${names.join(", ")}) VALUES (${placeholders.join(", ")})`,
            row
        );
    }

    /** Runs the calculation and returns one airport. */
    async function calculateAirport(faaCode: string) {
        const { airports } = await calculateOperationalPressure(connection);
        const airport = airports.find((candidate) => candidate.faaCode === faaCode);
        assert.ok(airport, `${faaCode} is missing from the result`);
        return airport;
    }

    test("returns the period of the data", async () => {
        const { period } = await calculateOperationalPressure(connection);
        assert.deepEqual(period, { from: "2025-10", to: "2026-09" });
    });

    describe("excess taxi time", () => {
        test("gives each direction half of the result, also with a different number of flights", async () => {
            // Three departures from SFO: 0, 0 and 9 minutes above the fastest, 3 on average.
            await addFlight({ taxi_out_minutes: 10 });
            await addFlight({ taxi_out_minutes: 10 });
            await addFlight({ taxi_out_minutes: 19 });
            // Two arrivals at SFO: 0 and 2 minutes above the fastest, 1 on average.
            await addFlight({ origin_faa_code: "LAX", dest_faa_code: "SFO", taxi_in_minutes: 4 });
            await addFlight({ origin_faa_code: "LAX", dest_faa_code: "SFO", taxi_in_minutes: 6 });

            const { excessTaxi } = await calculateAirport("SFO");
            assert.deepEqual(excessTaxi, {
                taxiOut: { baselineMinutes: 10, excessMinutes: 3, movements: 3 },
                taxiIn: { baselineMinutes: 4, excessMinutes: 1, movements: 2 },
                excessMinutes: 2
            });
        });

        test("counts a taxi faster than the baseline as zero", async () => {
            // With 20 flights the baseline is the second fastest, so one flight is below it.
            await addFlight({ taxi_out_minutes: 2 });
            for (let i = 0; i < 19; i++) {
                await addFlight({ taxi_out_minutes: 10 });
            }

            const { excessTaxi } = await calculateAirport("SFO");
            assert.equal(excessTaxi.taxiOut?.baselineMinutes, 10);
            assert.equal(excessTaxi.taxiOut?.excessMinutes, 0);
        });

        test("leaves out cancelled and diverted flights and flights outside the 12 months", async () => {
            await addFlight();
            await addFlight({ taxi_out_minutes: 90, is_cancelled: true });
            await addFlight({ taxi_out_minutes: 90, is_diverted: true });
            await addFlight({ taxi_out_minutes: 90, flight_date: "2025-09-30" });
            await addFlight({ taxi_out_minutes: 90, flight_date: "2026-10-01" });

            const { excessTaxi } = await calculateAirport("SFO");
            assert.deepEqual(excessTaxi.taxiOut, {
                baselineMinutes: 15,
                excessMinutes: 0,
                movements: 1
            });
        });

        test("keeps a valid departure when the taxi time of the arrival is not valid", async () => {
            await addFlight({ taxi_in_minutes: null });
            await addFlight({ taxi_in_minutes: 0 });

            const sfo = await calculateAirport("SFO");
            const lax = await calculateAirport("LAX");
            assert.equal(sfo.excessTaxi.taxiOut?.movements, 2);
            assert.equal(lax.excessTaxi.taxiIn, null);
        });

        test("has no combined result when a direction is missing", async () => {
            await addFlight();

            const { excessTaxi, peakHoursComparison } = await calculateAirport("SFO");
            assert.equal(excessTaxi.taxiOut?.movements, 1);
            assert.equal(excessTaxi.taxiIn, null);
            assert.equal(excessTaxi.excessMinutes, null);
            assert.equal(peakHoursComparison.peak.excessMinutes, null);
            assert.equal(peakHoursComparison.extraMinutes, null);
        });
    });

    describe("NAS delay", () => {
        test("is counted where the flight landed, for each arrival including those on time", async () => {
            await addFlight({ arrival_delay_minutes: 40, air_system_delay_minutes: 30 });
            await addFlight({ arrival_delay_minutes: 20, air_system_delay_minutes: 0 });
            await addFlight();

            const sfo = await calculateAirport("SFO");
            const lax = await calculateAirport("LAX");
            assert.equal(sfo.nasDelay.minutesPerArrival, null);
            assert.deepEqual(lax.nasDelay, {
                minutesPerArrival: 10,
                totalMinutes: 30,
                arrivals: 3,
                arrivalsWithReportedCause: 2,
                lateArrivalsWithoutCause: 0
            });
        });

        test("does not depend on the taxi times", async () => {
            await addFlight({ arrival_delay_minutes: 40, air_system_delay_minutes: 30, taxi_in_minutes: null });

            const { nasDelay } = await calculateAirport("LAX");
            assert.equal(nasDelay.minutesPerArrival, 30);
        });

        test("reports late arrivals that have no cause", async () => {
            await addFlight({ arrival_delay_minutes: 15 });
            await addFlight({ arrival_delay_minutes: 14 });

            const { nasDelay } = await calculateAirport("LAX");
            assert.equal(nasDelay.lateArrivalsWithoutCause, 1);
        });
    });

    describe("peak hours comparison", () => {
        /** Adds a flight out of SFO and a flight into SFO, both scheduled in the same hour. */
        async function addHour(hour: number, taxiOut: number, taxiIn: number, changes = {}) {
            const time = `${String(hour).padStart(2, "0")}:15:00`;
            await addFlight({
                scheduled_departure_time: time,
                taxi_out_minutes: taxiOut,
                ...changes
            });
            await addFlight({
                origin_faa_code: "LAX",
                dest_faa_code: "SFO",
                scheduled_arrival_time: time,
                taxi_in_minutes: taxiIn,
                ...changes
            });
        }

        test("compares the busiest hours with the other hours", async () => {
            settings.peakHourCount = 1;
            await addHour(9, 20, 8);
            await addHour(9, 20, 8);
            await addHour(14, 12, 4);
            await addHour(20, 10, 4);

            // The baselines are 10 and 4. At 9:00 the excess is 10 and 4, and later 1 and 0.
            const { peakHoursComparison } = await calculateAirport("SFO");
            assert.deepEqual(peakHoursComparison.peakHours, [{ hour: 9, scheduledFlights: 4 }]);
            assert.deepEqual(peakHoursComparison.peak, {
                taxiOutExcessMinutes: 10,
                taxiInExcessMinutes: 4,
                taxiOutMovements: 2,
                taxiInMovements: 2,
                excessMinutes: 7
            });
            assert.equal(peakHoursComparison.offPeak.excessMinutes, 0.5);
            assert.equal(peakHoursComparison.extraMinutes, 6.5);
            assert.equal(peakHoursComparison.percentChange, 1300);
        });

        test("keeps a negative result when the busiest hours are faster", async () => {
            settings.peakHourCount = 1;
            await addHour(9, 10, 4);
            await addHour(9, 10, 4);
            await addHour(14, 14, 4);

            const { peakHoursComparison } = await calculateAirport("SFO");
            assert.equal(peakHoursComparison.extraMinutes, -2);
            assert.equal(peakHoursComparison.percentChange, -100);
        });

        test("has no percentage when the other hours have no excess time", async () => {
            settings.peakHourCount = 1;
            await addHour(9, 10, 4);
            await addHour(9, 14, 4);
            await addHour(14, 10, 4);

            const { peakHoursComparison } = await calculateAirport("SFO");
            assert.equal(peakHoursComparison.extraMinutes, 1);
            assert.equal(peakHoursComparison.percentChange, null);
        });

        test("chooses the earlier hours when several are equally busy", async () => {
            for (const hour of [21, 6, 18, 9, 12, 15]) {
                await addHour(hour, 10, 4);
            }

            const { peakHoursComparison } = await calculateAirport("SFO");
            const hours = peakHoursComparison.peakHours.map((peakHour) => peakHour.hour);
            assert.deepEqual(hours, [6, 9, 12, 15]);
        });

        test("counts cancelled and diverted flights when choosing the busiest hours", async () => {
            settings.peakHourCount = 1;
            await addHour(9, 10, 4);
            await addHour(14, 10, 4, { is_cancelled: true });
            await addHour(14, 10, 4, { is_diverted: true });

            const { peakHoursComparison } = await calculateAirport("SFO");
            assert.deepEqual(peakHoursComparison.peakHours, [{ hour: 14, scheduledFlights: 4 }]);
            assert.equal(peakHoursComparison.peak.taxiOutMovements, 0);
        });

        test("leaves a flight without a scheduled time out of the hours only", async () => {
            await addFlight({ scheduled_departure_time: null });
            await addFlight();

            const { excessTaxi, peakHoursComparison } = await calculateAirport("SFO");
            assert.equal(excessTaxi.taxiOut?.movements, 2);
            assert.equal(peakHoursComparison.peak.taxiOutMovements + peakHoursComparison.offPeak.taxiOutMovements, 1);
        });

        test("does not change the other measures when the number of busiest hours changes", async () => {
            await addHour(9, 20, 8);
            await addHour(9, 20, 8);
            await addHour(14, 12, 4);
            const before = await calculateAirport("SFO");

            settings.peakHourCount = 1;
            const after = await calculateAirport("SFO");
            assert.deepEqual(after.excessTaxi, before.excessTaxi);
            assert.deepEqual(after.nasDelay, before.nasDelay);
            assert.notDeepEqual(after.peakHoursComparison, before.peakHoursComparison);
        });
    });
});
