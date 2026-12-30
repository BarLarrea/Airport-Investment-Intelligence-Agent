// Reads the clean tables that the ETL prepared, for calculating the three scores:
//   saturation            from `bts_route_traffic`
//   passenger growth      from `bts_route_traffic`
//   operational pressure  from `bts_flights`
// The policy, such as the months and the limits, comes from the metrics that call it.

import { listValue } from "@duckdb/node-api";
import { getConnection } from "../../../connection.js";
import { excessTaxiSql } from "./excessTaxiSql.js";
import { nasDelaySql } from "./nasDelaySql.js";
import { passengerGrowthSql } from "./passengerGrowthSql.js";
import { peakHoursSql } from "./peakHoursSql.js";
import { routeSaturationSql } from "./routeSaturationSql.js";

// ----- Saturation -----

/** The limits of the saturation, in percent. They are explained in `businessConfig`. */
export interface RouteSaturationLimits {
    intensityStartsAt: number;
    intensityExponent: number;
    saturatedMonthFrom: number;
    nearlyFullFrom: number;
}

/** One route: from an airport to a destination. The three parts are from 0 to 100. */
export interface RouteSaturation {
    originFaaCode: string;
    /** FAA code, or the BTS code for an airport abroad. */
    destCode: string;
    seats: number;
    passengers: number;
    occupancy: number;
    intensity: number;
    persistence: number;
    flights: number;
    /** Flights in the months when the route was nearly full. */
    nearlyFullFlights: number;
}

/** Returns all the routes with scheduled passenger flights, in the order of their codes. */
export async function findRouteSaturation(
    months: string[],
    limits: RouteSaturationLimits
): Promise<RouteSaturation[]> {
    const connection = getConnection();
    const result = await connection.runAndReadAll(routeSaturationSql, {
        months: listValue(months),
        monthsInYear: months.length,
        intensityStartsAt: limits.intensityStartsAt,
        intensityExponent: limits.intensityExponent,
        saturatedMonthFrom: limits.saturatedMonthFrom,
        nearlyFullFrom: limits.nearlyFullFrom
    });
    const routes = result.getRowObjectsJson();
    return routes as unknown as RouteSaturation[];
}

// ----- Passenger growth -----

/** The totals of one airport in the latest year and in the year before it. */
export interface AirportTotals {
    faaCode: string;
    previousPassengers: number;
    latestPassengers: number;
    previousSeats: number;
    latestSeats: number;
    previousFlights: number;
    latestFlights: number;
}

/** Returns all the airports with scheduled passenger flights in one of the years, in the order of their codes. */
export async function findYearlyTotals(
    months: string[],
    previousMonths: string[]
): Promise<AirportTotals[]> {
    const connection = getConnection();
    const result = await connection.runAndReadAll(passengerGrowthSql, {
        months: listValue(months),
        previousMonths: listValue(previousMonths)
    });
    const airports = result.getRowObjectsJson();
    return airports as unknown as AirportTotals[];
}

// ----- Operational pressure -----
// The names of the fields are the names of the columns in the queries.

/** The taxi times of one airport. The minutes are null in a direction without flights. */
export interface ExcessTaxiRow {
    faa_code: string;
    in_baseline: number | null;
    in_excess: number | null;
    in_movements: number;
    out_baseline: number | null;
    out_excess: number | null;
    out_movements: number;
    excess: number | null;
}

/** The arrival delay of one airport that was caused by the aviation system. */
export interface NasDelayRow {
    faa_code: string;
    total_minutes: number;
    arrivals: number;
    minutes_per_arrival: number | null;
    with_cause: number;
    late_without_cause: number;
}

/** The excess taxi time of one airport in its busiest hours and in its other hours. */
export interface PeakHoursRow {
    faa_code: string;
    peak_hours: { hour: number; scheduledFlightsPerYear: number }[];
    peak_in_excess: number | null;
    peak_out_excess: number | null;
    peak_in_movements: number;
    peak_out_movements: number;
    peak_excess: number | null;
    other_in_excess: number | null;
    other_out_excess: number | null;
    other_in_movements: number;
    other_out_movements: number;
    other_excess: number | null;
    extra_minutes: number | null;
    percent_change: number | null;
}

export async function findExcessTaxi(
    months: string[],
    baselinePercentile: number
): Promise<ExcessTaxiRow[]> {
    const connection = getConnection();
    const result = await connection.runAndReadAll(excessTaxiSql, {
        months: listValue(months),
        baselinePercentile
    });
    const rows = result.getRowObjectsJson();
    return rows as unknown as ExcessTaxiRow[];
}

export async function findNasDelay(
    months: string[],
    delayCauseFrom: number
): Promise<NasDelayRow[]> {
    const connection = getConnection();
    const result = await connection.runAndReadAll(nasDelaySql, {
        months: listValue(months),
        delayCauseFrom
    });
    const rows = result.getRowObjectsJson();
    return rows as unknown as NasDelayRow[];
}

export async function findPeakHours(
    months: string[],
    baselinePercentile: number,
    peakHourCount: number
): Promise<PeakHoursRow[]> {
    const connection = getConnection();
    const result = await connection.runAndReadAll(peakHoursSql, {
        months: listValue(months),
        baselinePercentile,
        peakHourCount
    });
    const rows = result.getRowObjectsJson();
    return rows as unknown as PeakHoursRow[];
}
