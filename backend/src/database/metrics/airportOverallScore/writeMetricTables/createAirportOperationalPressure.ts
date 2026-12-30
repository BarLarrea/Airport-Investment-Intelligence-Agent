// Saves the results of `calculateOperationalPressure` in the table `airport_operational_pressure`.

import {
    INTEGER,
    LIST,
    listValue,
    STRUCT,
    structValue,
    type DuckDBConnection
} from "@duckdb/node-api";
import type { AirportOperationalPressure } from "../../../../analytics/metrics/airportOverallScore/operationalPressure/calculateOperationalPressure.js";
import type { Period } from "../../../../analytics/metrics/period.js";
import { insertRow } from "./insertRow.js";

/** Creates the table `airport_operational_pressure`, one row per airport. */
export async function createAirportOperationalPressure(
    connection: DuckDBConnection,
    period: Period,
    airports: AirportOperationalPressure[]
): Promise<void> {
    // A column without NOT NULL is empty when the airport has no flights to measure it from.
    // The columns that start with peak_ are the busiest hours, and other_ are the other hours.
    await connection.run(`--sql
        CREATE OR REPLACE TABLE airport_operational_pressure (
            faa_code VARCHAR PRIMARY KEY,
            period_from VARCHAR NOT NULL,
            period_to VARCHAR NOT NULL,
            score DOUBLE,
            taxi_in_points DOUBLE,
            taxi_out_points DOUBLE,
            nas_delay_points DOUBLE,

            taxi_in_baseline_minutes INTEGER,
            taxi_in_excess_minutes DOUBLE,
            taxi_in_flights INTEGER,
            taxi_out_baseline_minutes INTEGER,
            taxi_out_excess_minutes DOUBLE,
            taxi_out_flights INTEGER,
            average_excess_minutes DOUBLE,

            nas_delay_minutes_per_arrival DOUBLE,
            nas_delay_total_minutes INTEGER NOT NULL,
            arrivals INTEGER NOT NULL,
            arrivals_with_reported_cause INTEGER NOT NULL,
            late_arrivals_without_cause INTEGER NOT NULL,

            peak_hours STRUCT(hour INTEGER, scheduled_flights_per_year INTEGER)[] NOT NULL,
            peak_taxi_in_excess_minutes DOUBLE,
            peak_taxi_out_excess_minutes DOUBLE,
            peak_taxi_in_flights INTEGER NOT NULL,
            peak_taxi_out_flights INTEGER NOT NULL,
            peak_average_excess_minutes DOUBLE,
            other_taxi_in_excess_minutes DOUBLE,
            other_taxi_out_excess_minutes DOUBLE,
            other_taxi_in_flights INTEGER NOT NULL,
            other_taxi_out_flights INTEGER NOT NULL,
            other_average_excess_minutes DOUBLE,
            extra_minutes_in_peak_hours DOUBLE,
            extra_percent_in_peak_hours DOUBLE
        )
    `);

    const listTypes = {
        peak_hours: LIST(STRUCT({ hour: INTEGER, scheduled_flights_per_year: INTEGER }))
    };
    for (const airport of airports) {
        const { scoreParts, nasDelay, peakHoursComparison } = airport;
        const { taxiIn, taxiOut, averageExcessMinutes } = airport.excessTaxi;
        const { peakHoursTaxi, otherHoursTaxi } = peakHoursComparison;

        const peakHourValues = peakHoursComparison.peakHours.map((peakHour) =>
            structValue({
                hour: peakHour.hour,
                scheduled_flights_per_year: peakHour.scheduledFlightsPerYear
            })
        );

        // `?.` and `?? null` keep a missing part empty in the table, and not zero.
        const row = {
            faa_code: airport.faaCode,
            period_from: period.from,
            period_to: period.to,
            score: airport.score,
            taxi_in_points: scoreParts?.taxiIn ?? null,
            taxi_out_points: scoreParts?.taxiOut ?? null,
            nas_delay_points: scoreParts?.nasDelay ?? null,

            taxi_in_baseline_minutes: taxiIn?.baselineMinutes ?? null,
            taxi_in_excess_minutes: taxiIn?.excessMinutes ?? null,
            taxi_in_flights: taxiIn?.flights ?? null,
            taxi_out_baseline_minutes: taxiOut?.baselineMinutes ?? null,
            taxi_out_excess_minutes: taxiOut?.excessMinutes ?? null,
            taxi_out_flights: taxiOut?.flights ?? null,
            average_excess_minutes: averageExcessMinutes,

            nas_delay_minutes_per_arrival: nasDelay.minutesPerArrival,
            nas_delay_total_minutes: nasDelay.totalMinutes,
            arrivals: nasDelay.arrivals,
            arrivals_with_reported_cause: nasDelay.arrivalsWithReportedCause,
            late_arrivals_without_cause: nasDelay.lateArrivalsWithoutCause,

            peak_hours: listValue(peakHourValues),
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
        };
        await insertRow(connection, "airport_operational_pressure", row, listTypes);
    }
}
