// Saves the results of `calculatePassengerGrowth` in the table `airport_passenger_growth`.

import type { DuckDBConnection } from "@duckdb/node-api";
import type { AirportGrowth } from "../../../../analytics/metrics/airportOverallScore/passengerGrowth/calculatePassengerGrowth.js";
import type { Period } from "../../../../analytics/metrics/period.js";
import { insertRow } from "./insertRow.js";

/** Creates the table `airport_passenger_growth`, one row per airport. */
export async function createAirportPassengerGrowth(
    connection: DuckDBConnection,
    latestPeriod: Period,
    previousPeriod: Period,
    airports: AirportGrowth[]
): Promise<void> {
    // The score and the percentages are empty (NULL) when the previous year is 0.
    await connection.run(`--sql
        CREATE OR REPLACE TABLE airport_passenger_growth (
            faa_code VARCHAR PRIMARY KEY,
            latest_period_from VARCHAR NOT NULL,
            latest_period_to VARCHAR NOT NULL,
            previous_period_from VARCHAR NOT NULL,
            previous_period_to VARCHAR NOT NULL,
            score DOUBLE,
            previous_passengers INTEGER NOT NULL,
            latest_passengers INTEGER NOT NULL,
            passengers_growth_percent DOUBLE,
            previous_seats INTEGER NOT NULL,
            latest_seats INTEGER NOT NULL,
            seats_growth_percent DOUBLE,
            previous_flights INTEGER NOT NULL,
            latest_flights INTEGER NOT NULL,
            flights_growth_percent DOUBLE
        )
    `);

    for (const airport of airports) {
        const { passengers, seats, flights } = airport;
        await insertRow(connection, "airport_passenger_growth", {
            faa_code: airport.faaCode,
            latest_period_from: latestPeriod.from,
            latest_period_to: latestPeriod.to,
            previous_period_from: previousPeriod.from,
            previous_period_to: previousPeriod.to,
            score: airport.score,
            previous_passengers: passengers.previousYear,
            latest_passengers: passengers.latestYear,
            passengers_growth_percent: passengers.growthPercent,
            previous_seats: seats.previousYear,
            latest_seats: seats.latestYear,
            seats_growth_percent: seats.growthPercent,
            previous_flights: flights.previousYear,
            latest_flights: flights.latestYear,
            flights_growth_percent: flights.growthPercent
        });
    }
}
