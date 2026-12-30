import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { DuckDBInstance, type DuckDBConnection } from "@duckdb/node-api";
import { materializeMetrics } from "../../../src/analytics/materialization/materializeMetrics.js";
import { calculateOverallScore } from "../../../src/analytics/metrics/airportOverallScore/calculateOverallScore.js";
import { calculateOperationalPressure } from "../../../src/analytics/metrics/airportOverallScore/operationalPressure/calculateOperationalPressure.js";
import { calculatePassengerGrowth } from "../../../src/analytics/metrics/airportOverallScore/passengerGrowth/calculatePassengerGrowth.js";
import { calculateSaturation } from "../../../src/analytics/metrics/airportOverallScore/saturation/calculateSaturation.js";
import { setConnection } from "../../../src/database/connection.js";
import { createEmptyTables } from "../../createEmptyTables.js";

const metricTables = [
    "airport_saturation",
    "airport_operational_pressure",
    "airport_passenger_growth",
    "airport_overall_scores"
];

describe("materializeMetrics", () => {
    let connection: DuckDBConnection;

    // Every test starts with three airports. BOS has all the data, HVN has no on-time
    // flights, and NEW has no previous year and no departures in the on-time data.
    beforeEach(async () => {
        const database = await DuckDBInstance.create(":memory:");
        connection = await database.connect();
        setConnection(connection);
        await createEmptyTables(connection);

        await addTraffic("BOS", 2025, 700);
        await addTraffic("BOS", 2026, 870);
        await addTraffic("HVN", 2025, 900);
        await addTraffic("HVN", 2026, 800);
        await addTraffic("NEW", 2026, 910);

        // The second departure has a longer taxi, so the averages are not round numbers.
        await connection.run(`--sql
            INSERT INTO bts_flights VALUES
                ('2026-08-15', 'BOS', 'XXX', '08:30', '10:00', 10, 5, 0, NULL, false, false, NULL),
                ('2026-08-15', 'BOS', 'XXX', '09:30', '11:00', 17, 5, 0, NULL, false, false, NULL),
                ('2026-08-15', 'BOS', 'XXX', '09:40', '11:10', 10, 5, 0, NULL, false, false, NULL),
                ('2026-08-15', 'XXX', 'BOS', '08:30', '10:00', 10, 6, 60, 7, false, false, NULL),
                ('2026-08-15', 'XXX', 'NEW', '08:30', '10:00', 10, 6, 0, NULL, false, false, NULL)
        `);
    });

    /** Adds one month of scheduled flights with 1,000 seats. */
    async function addTraffic(faaCode: string, year: number, passengers: number) {
        await connection.run(
            `INSERT INTO bts_route_traffic
             VALUES ($year, 8, $faaCode, $faaCode, 'XXX', 'XXX', 'F', 10, 1000, $passengers, 500)`,
            { year, faaCode, passengers }
        );
    }

    async function readTable(tableName: string): Promise<Record<string, any>[]> {
        const result = await connection.runAndReadAll(`SELECT * FROM ${tableName}`);
        return result.getRowObjectsJson();
    }

    async function readMetricTables() {
        const tables: Record<string, any>[][] = [];
        for (const tableName of metricTables) {
            tables.push(await readTable(tableName));
        }
        return tables;
    }

    async function readAirport(tableName: string, faaCode: string) {
        const rows = await readTable(tableName);
        return rows.find((row) => row.faa_code === faaCode);
    }

    test("saves the exact saturation of every airport", async () => {
        await materializeMetrics();

        const airports = await calculateSaturation();
        const expected = airports.map((airport) => ({
            faa_code: airport.faaCode,
            period_from: "2025-10",
            period_to: "2026-09",
            score: airport.score,
            occupancy: airport.occupancy,
            intensity: airport.intensity,
            persistence: airport.persistence,
            route_count: airport.routeCount,
            seats: airport.seats,
            passengers: airport.passengers
        }));
        assert.equal(expected.length, 3);
        assert.deepEqual(await readTable("airport_saturation"), expected);
    });

    test("saves the exact operational pressure, with the parts that explain it", async () => {
        await materializeMetrics();

        const { airports } = await calculateOperationalPressure();
        const airport = airports.find((item) => item.faaCode === "BOS")!;
        const { excessTaxi, nasDelay, peakHoursComparison } = airport;
        const { peakHours, peakHoursTaxi, otherHoursTaxi } = peakHoursComparison;
        assert.deepEqual(await readAirport("airport_operational_pressure", "BOS"), {
            faa_code: "BOS",
            period_from: "2025-10",
            period_to: "2026-09",
            score: airport.score,
            taxi_in_points: airport.scoreParts!.taxiIn,
            taxi_out_points: airport.scoreParts!.taxiOut,
            nas_delay_points: airport.scoreParts!.nasDelay,
            taxi_in_baseline_minutes: excessTaxi.taxiIn!.baselineMinutes,
            taxi_in_excess_minutes: excessTaxi.taxiIn!.excessMinutes,
            taxi_in_flights: excessTaxi.taxiIn!.flights,
            taxi_out_baseline_minutes: excessTaxi.taxiOut!.baselineMinutes,
            taxi_out_excess_minutes: excessTaxi.taxiOut!.excessMinutes,
            taxi_out_flights: excessTaxi.taxiOut!.flights,
            average_excess_minutes: excessTaxi.averageExcessMinutes,
            nas_delay_minutes_per_arrival: nasDelay.minutesPerArrival,
            nas_delay_total_minutes: nasDelay.totalMinutes,
            arrivals: nasDelay.arrivals,
            arrivals_with_reported_cause: nasDelay.arrivalsWithReportedCause,
            late_arrivals_without_cause: nasDelay.lateArrivalsWithoutCause,
            peak_hours: peakHours.map((peakHour) => ({
                hour: peakHour.hour,
                scheduled_flights_per_year: peakHour.scheduledFlightsPerYear
            })),
            peak_taxi_in_excess_minutes: peakHoursTaxi.taxiInExcessMinutes,
            peak_taxi_out_excess_minutes: peakHoursTaxi.taxiOutExcessMinutes,
            peak_taxi_in_flights: peakHoursTaxi.taxiInFlights,
            peak_taxi_out_flights: peakHoursTaxi.taxiOutFlights,
            peak_average_excess_minutes: peakHoursTaxi.averageExcessMinutes,
            other_taxi_in_excess_minutes: otherHoursTaxi.taxiInExcessMinutes,
            other_taxi_out_excess_minutes: otherHoursTaxi.taxiOutExcessMinutes,
            other_taxi_in_flights: otherHoursTaxi.taxiInFlights,
            other_taxi_out_flights: otherHoursTaxi.taxiOutFlights,
            other_average_excess_minutes: otherHoursTaxi.averageExcessMinutes,
            extra_minutes_in_peak_hours: peakHoursComparison.extraMinutesInPeakHours,
            extra_percent_in_peak_hours: peakHoursComparison.extraPercentInPeakHours
        });
    });

    test("saves the exact passenger growth of every airport", async () => {
        await materializeMetrics();

        const { airports } = await calculatePassengerGrowth();
        const expected = airports.map((airport) => ({
            faa_code: airport.faaCode,
            latest_period_from: "2025-10",
            latest_period_to: "2026-09",
            previous_period_from: "2024-10",
            previous_period_to: "2025-09",
            score: airport.score,
            previous_passengers: airport.passengers.previousYear,
            latest_passengers: airport.passengers.latestYear,
            passengers_growth_percent: airport.passengers.growthPercent,
            previous_seats: airport.seats.previousYear,
            latest_seats: airport.seats.latestYear,
            seats_growth_percent: airport.seats.growthPercent,
            previous_flights: airport.flights.previousYear,
            latest_flights: airport.flights.latestYear,
            flights_growth_percent: airport.flights.growthPercent
        }));
        assert.equal(expected.length, 3);
        assert.deepEqual(await readTable("airport_passenger_growth"), expected);
    });

    test("saves the exact overall scores and the reasons for missing ones", async () => {
        await materializeMetrics();

        const { airports } = await calculateOverallScore();
        const expected = airports.map((airport) => ({
            faa_code: airport.faaCode,
            period_from: "2025-10",
            period_to: "2026-09",
            score: airport.score,
            saturation_score: airport.scoreParts.saturation,
            operational_pressure_score: airport.scoreParts.operationalPressure,
            passenger_growth_score: airport.scoreParts.passengerGrowth,
            missing_data: airport.missingData,
            passengers: airport.passengers
        }));
        assert.equal(expected.length, 3);
        assert.deepEqual(await readTable("airport_overall_scores"), expected);
    });

    test("keeps missing data empty, and not zero", async () => {
        await materializeMetrics();

        // No on-time flights at all, so there is no row.
        assert.equal(await readAirport("airport_operational_pressure", "HVN"), undefined);
        const withoutPressure = await readAirport("airport_overall_scores", "HVN");
        assert.equal(withoutPressure?.score, null);
        assert.equal(withoutPressure?.operational_pressure_score, null);
        assert.equal(withoutPressure?.missing_data.length, 1);

        // Only arrivals, so the taxi out is unknown and the taxi in is a measured zero.
        const withoutDepartures = await readAirport("airport_operational_pressure", "NEW");
        assert.equal(withoutDepartures?.score, null);
        assert.equal(withoutDepartures?.taxi_out_excess_minutes, null);
        assert.equal(withoutDepartures?.taxi_in_excess_minutes, 0);

        const withoutPreviousYear = await readAirport("airport_passenger_growth", "NEW");
        assert.equal(withoutPreviousYear?.score, null);
        assert.equal(withoutPreviousYear?.passengers_growth_percent, null);
        assert.equal(withoutPreviousYear?.previous_passengers, 0);
    });

    test("gives the same tables when it runs again", async () => {
        await materializeMetrics();
        const firstRun = await readMetricTables();

        await materializeMetrics();
        assert.deepEqual(await readMetricTables(), firstRun);
    });

    test("replaces the old results when the clean data changes", async () => {
        await materializeMetrics();
        await connection.run("DELETE FROM bts_route_traffic WHERE origin_faa_code = 'HVN'");

        await materializeMetrics();
        assert.equal(await readAirport("airport_saturation", "HVN"), undefined);
        assert.equal(await readAirport("airport_overall_scores", "HVN"), undefined);
    });

    test("keeps all the old tables when saving the last one fails", async () => {
        await materializeMetrics();
        const [saturation, pressure, growth] = await readMetricTables();

        // A view with the name of the last table makes its creation fail.
        await connection.run("DROP TABLE airport_overall_scores");
        await connection.run("CREATE VIEW airport_overall_scores AS SELECT 1 AS placeholder");
        await addTraffic("ACK", 2026, 500);

        await assert.rejects(materializeMetrics(), /Saving the metric tables/);
        assert.deepEqual(await readTable("airport_saturation"), saturation);
        assert.deepEqual(await readTable("airport_operational_pressure"), pressure);
        assert.deepEqual(await readTable("airport_passenger_growth"), growth);

        // The connection still works after the failure.
        await connection.run("DROP VIEW airport_overall_scores");
        await materializeMetrics();
        assert.notEqual(await readAirport("airport_saturation", "ACK"), undefined);
    });

    test("does not change the clean tables", async () => {
        const trafficBefore = await readTable("bts_route_traffic");
        const flightsBefore = await readTable("bts_flights");

        await materializeMetrics();
        assert.deepEqual(await readTable("bts_route_traffic"), trafficBefore);
        assert.deepEqual(await readTable("bts_flights"), flightsBefore);
    });
});
