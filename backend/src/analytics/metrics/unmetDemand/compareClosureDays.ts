// Compares the NAS delay of an airport on the days when one of its runways was closed with
// its NAS delay on the other days of the 12 months. A difference does not prove that the
// closure caused it: the season and the weather also change between the two groups of days.

import { listValue } from "@duckdb/node-api";
import { businessConfig } from "../../../config/businessConfig.js";
import { getConnection } from "../../../database/connection.js";
import { flightsSql } from "../airportOverallScore/operationalPressure/flightsSql.js";

/** NAS delay in minutes for each arrival. Null when no flight landed on such days. */
export interface ClosureDaysComparison {
    minutesOnClosureDays: number | null;
    minutesOnOtherDays: number | null;
}

/** Compares the days of one airport. The dates of its closures come from `faa_runway_closures`. */
export async function compareClosureDays(faaCode: string): Promise<ClosureDaysComparison> {
    const { months } = businessConfig.operationalPressure;

    const connection = getConnection();
    const result = await connection.runAndReadAll(
        `--sql
        WITH ${flightsSql},
        arrivals AS (
            SELECT
                COALESCE(air_system_delay_minutes, 0) AS delay,
                EXISTS (
                    SELECT 1 FROM faa_runway_closures AS closures
                    WHERE closures.faa_code = $faaCode
                      AND flight_date BETWEEN closures.start_date AND closures.end_date
                ) AS is_closure_day
            FROM completed_flights
            WHERE dest_faa_code = $faaCode
        )
        SELECT
            AVG(delay) FILTER (is_closure_day) AS closure_days,
            AVG(delay) FILTER (NOT is_closure_day) AS other_days
        FROM arrivals
        `,
        { months: listValue(months), faaCode }
    );

    // The query always returns one row, also when the airport has no flights.
    const [row] = result.getRowObjectsJson() as any[];
    return {
        minutesOnClosureDays: row.closure_days,
        minutesOnOtherDays: row.other_days
    };
}
