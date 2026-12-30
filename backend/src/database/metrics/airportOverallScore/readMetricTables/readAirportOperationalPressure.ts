// Reads the saved operational pressure from the table `airport_operational_pressure`.

import type { TaxiDirection } from "../../../../analytics/metrics/airportOverallScore/operationalPressure/calculateExcessTaxi.js";
import type {
    AirportOperationalPressure,
    ScoreParts
} from "../../../../analytics/metrics/airportOverallScore/operationalPressure/calculateOperationalPressure.js";
import type { Period } from "../../../../analytics/metrics/period.js";
import { readRows, type Row } from "./readRows.js";

export interface SavedOperationalPressure extends AirportOperationalPressure {
    period: Period;
}

/**
 * Returns the same airports as `calculateOperationalPressure`, in the same order, with the period added.
 * With FAA codes, returns only these airports. Without codes, returns all of them.
 */
export async function readAirportOperationalPressure(
    faaCodes?: string[]
): Promise<SavedOperationalPressure[]> {
    const rows = await readRows(
        "airport_operational_pressure",
        "score",
        faaCodes
    );
    return rows.map((row) => ({
        faaCode: row.faa_code,
        period: { from: row.period_from, to: row.period_to },
        score: row.score,
        scoreParts: toScoreParts(row),
        excessTaxi: {
            taxiIn: toTaxiDirection(row, "taxi_in"),
            taxiOut: toTaxiDirection(row, "taxi_out"),
            averageExcessMinutes: row.average_excess_minutes
        },
        nasDelay: {
            minutesPerArrival: row.nas_delay_minutes_per_arrival,
            totalMinutes: row.nas_delay_total_minutes,
            arrivals: row.arrivals,
            arrivalsWithReportedCause: row.arrivals_with_reported_cause,
            lateArrivalsWithoutCause: row.late_arrivals_without_cause
        },
        peakHoursComparison: {
            peakHours: row.peak_hours.map((peakHour: Row) => ({
                hour: peakHour.hour,
                scheduledFlightsPerYear: peakHour.scheduled_flights_per_year
            })),
            peakHoursTaxi: {
                taxiInExcessMinutes: row.peak_taxi_in_excess_minutes,
                taxiOutExcessMinutes: row.peak_taxi_out_excess_minutes,
                taxiInFlights: row.peak_taxi_in_flights,
                taxiOutFlights: row.peak_taxi_out_flights,
                averageExcessMinutes: row.peak_average_excess_minutes
            },
            otherHoursTaxi: {
                taxiInExcessMinutes: row.other_taxi_in_excess_minutes,
                taxiOutExcessMinutes: row.other_taxi_out_excess_minutes,
                taxiInFlights: row.other_taxi_in_flights,
                taxiOutFlights: row.other_taxi_out_flights,
                averageExcessMinutes: row.other_average_excess_minutes
            },
            extraMinutesInPeakHours: row.extra_minutes_in_peak_hours,
            extraPercentInPeakHours: row.extra_percent_in_peak_hours
        }
    }));
}

/** The three parts are saved together, so they are all empty when the airport has no score. */
function toScoreParts(row: Row): ScoreParts | null {
    if (row.score === null) {
        return null;
    }
    return {
        taxiIn: row.taxi_in_points,
        taxiOut: row.taxi_out_points,
        nasDelay: row.nas_delay_points
    };
}

/** The columns of a direction start with its name. They are empty when it has no flights. */
function toTaxiDirection(
    row: Row,
    direction: "taxi_in" | "taxi_out"
): TaxiDirection | null {
    const flights = row[`${direction}_flights`];
    if (flights === null) {
        return null;
    }
    return {
        baselineMinutes: row[`${direction}_baseline_minutes`],
        excessMinutes: row[`${direction}_excess_minutes`],
        flights
    };
}
