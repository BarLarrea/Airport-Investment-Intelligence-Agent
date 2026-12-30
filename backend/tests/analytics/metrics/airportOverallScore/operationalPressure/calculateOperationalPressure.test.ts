import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, test } from "node:test";
import { DuckDBInstance, type DuckDBConnection } from "@duckdb/node-api";
import { businessConfig } from "../../../../../src/config/businessConfig.js";
import { setConnection } from "../../../../../src/database/connection.js";
import { calculateOperationalPressure } from "../../../../../src/analytics/metrics/airportOverallScore/operationalPressure/calculateOperationalPressure.js";

describe("calculateOperationalPressure", () => {
    const settings = businessConfig.operationalPressure;
    const defaultPeakHourCount = settings.peakHourCount;
    let connection: DuckDBConnection;

    // Every test starts with an empty clean flights table.
    beforeEach(async () => {
        const database = await DuckDBInstance.create(":memory:");
        connection = await database.connect();
        setConnection(connection);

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
        const { airports } = await calculateOperationalPressure();
        const airport = airports.find((candidate) => candidate.faaCode === faaCode);
        assert.ok(airport, `${faaCode} is missing from the result`);
        return airport;
    }

    test("returns the period of the data", async () => {
        const { period } = await calculateOperationalPressure();
        assert.deepEqual(period, { from: "2025-10", to: "2026-09" });
    });

    describe("score", () => {
        /** Adds two departures and two arrivals at an airport. One of each is late by the given minutes. */
        async function addAirport(faaCode: string, taxiOut: number, taxiIn: number, nasDelay: number) {
            const departure = { origin_faa_code: faaCode, dest_faa_code: "XXX" };
            await addFlight({ ...departure, taxi_out_minutes: 10 });
            await addFlight({ ...departure, taxi_out_minutes: 10 + taxiOut });
            const arrival = { origin_faa_code: "XXX", dest_faa_code: faaCode };
            await addFlight({ ...arrival, taxi_in_minutes: 4 });
            await addFlight({
                ...arrival,
                taxi_in_minutes: 4 + taxiIn,
                arrival_delay_minutes: 60,
                air_system_delay_minutes: nasDelay
            });
        }

        test("combines taxi in, taxi out and NAS delay by their weights", async () => {
            // On average 7.5, 3 and 4.5 minutes, out of the 15 minutes that give 100 points.
            await addAirport("SFO", 15, 6, 9);

            const { score, scoreParts } = await calculateAirport("SFO");
            assert.deepEqual(scoreParts, { taxiOut: 50, taxiIn: 20, nasDelay: 30 });
            // 0.35 * 50 + 0.35 * 20 + 0.3 * 30
            assert.ok(score !== null && Math.abs(score - 33.5) < 0.0001);
        });

        test("is 0 when no time is lost, and at most 100", async () => {
            await addAirport("SNA", 0, 0, 0);
            await addAirport("ORD", 200, 200, 200);

            const sna = await calculateAirport("SNA");
            const ord = await calculateAirport("ORD");
            assert.equal(sna.score, 0);
            assert.ok(ord.score !== null && Math.abs(ord.score - 100) < 0.0001);
        });

        test("is missing when a direction has no flights", async () => {
            await addFlight();

            const { score, scoreParts } = await calculateAirport("SFO");
            assert.equal(score, null);
            assert.equal(scoreParts, null);
        });

        test("orders the airports from the highest score, and those without a score last", async () => {
            await addAirport("SNA", 2, 2, 2);
            await addAirport("LAX", 8, 8, 8);
            await addAirport("BUR", 2, 2, 2);
            await addFlight({ origin_faa_code: "AAA", dest_faa_code: "XXX" });

            const { airports } = await calculateOperationalPressure();
            const codes = airports.map((airport) => airport.faaCode).filter((code) => code !== "XXX");
            assert.deepEqual(codes, ["LAX", "BUR", "SNA", "AAA"]);
        });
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
                taxiOut: { baselineMinutes: 10, excessMinutes: 3, flights: 3 },
                taxiIn: { baselineMinutes: 4, excessMinutes: 1, flights: 2 },
                averageExcessMinutes: 2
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
                flights: 1
            });
        });

        test("keeps a valid departure when the taxi time of the arrival is not valid", async () => {
            await addFlight({ taxi_in_minutes: null });
            await addFlight({ taxi_in_minutes: 0 });

            const sfo = await calculateAirport("SFO");
            const lax = await calculateAirport("LAX");
            assert.equal(sfo.excessTaxi.taxiOut?.flights, 2);
            assert.equal(lax.excessTaxi.taxiIn, null);
        });

        test("has no combined result when a direction is missing", async () => {
            await addFlight();

            const { excessTaxi, peakHoursComparison } = await calculateAirport("SFO");
            assert.equal(excessTaxi.taxiOut?.flights, 1);
            assert.equal(excessTaxi.taxiIn, null);
            assert.equal(excessTaxi.averageExcessMinutes, null);
            assert.equal(peakHoursComparison.peakHoursTaxi.averageExcessMinutes, null);
            assert.equal(peakHoursComparison.extraMinutesInPeakHours, null);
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
            assert.deepEqual(peakHoursComparison.peakHours, [{ hour: 9, scheduledFlightsPerYear: 4 }]);
            assert.deepEqual(peakHoursComparison.peakHoursTaxi, {
                taxiOutExcessMinutes: 10,
                taxiInExcessMinutes: 4,
                taxiOutFlights: 2,
                taxiInFlights: 2,
                averageExcessMinutes: 7
            });
            assert.equal(peakHoursComparison.otherHoursTaxi.averageExcessMinutes, 0.5);
            assert.equal(peakHoursComparison.extraMinutesInPeakHours, 6.5);
            assert.equal(peakHoursComparison.extraPercentInPeakHours, 1300);
        });

        test("keeps a negative result when the busiest hours are faster", async () => {
            settings.peakHourCount = 1;
            await addHour(9, 10, 4);
            await addHour(9, 10, 4);
            await addHour(14, 14, 4);

            const { peakHoursComparison } = await calculateAirport("SFO");
            assert.equal(peakHoursComparison.extraMinutesInPeakHours, -2);
            assert.equal(peakHoursComparison.extraPercentInPeakHours, -100);
        });

        test("has no percentage when the other hours have no excess time", async () => {
            settings.peakHourCount = 1;
            await addHour(9, 10, 4);
            await addHour(9, 14, 4);
            await addHour(14, 10, 4);

            const { peakHoursComparison } = await calculateAirport("SFO");
            assert.equal(peakHoursComparison.extraMinutesInPeakHours, 1);
            assert.equal(peakHoursComparison.extraPercentInPeakHours, null);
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
            assert.deepEqual(peakHoursComparison.peakHours, [{ hour: 14, scheduledFlightsPerYear: 4 }]);
            assert.equal(peakHoursComparison.peakHoursTaxi.taxiOutFlights, 0);
        });

        test("leaves a flight without a scheduled time out of the hours only", async () => {
            await addFlight({ scheduled_departure_time: null });
            await addFlight();

            const { excessTaxi, peakHoursComparison } = await calculateAirport("SFO");
            assert.equal(excessTaxi.taxiOut?.flights, 2);
            assert.equal(peakHoursComparison.peakHoursTaxi.taxiOutFlights + peakHoursComparison.otherHoursTaxi.taxiOutFlights, 1);
        });

        test("does not change the other measures when the number of busiest hours changes", async () => {
            await addHour(9, 20, 8);
            await addHour(9, 20, 8);
            await addHour(14, 12, 4);
            const before = await calculateAirport("SFO");

            settings.peakHourCount = 1;
            const after = await calculateAirport("SFO");
            assert.equal(after.score, before.score);
            assert.deepEqual(after.excessTaxi, before.excessTaxi);
            assert.deepEqual(after.nasDelay, before.nasDelay);
            assert.notDeepEqual(after.peakHoursComparison, before.peakHoursComparison);
        });
    });
});
