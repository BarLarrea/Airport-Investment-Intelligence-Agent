// Saves the calculated metrics in four tables. Each `createAirport...` file in this folder
// creates one table and fills it, and this file runs the four of them together.

import type { OverallScores } from "../../../../analytics/metrics/airportOverallScore/calculateOverallScore.js";
import type { OperationalPressure } from "../../../../analytics/metrics/airportOverallScore/operationalPressure/calculateOperationalPressure.js";
import type { PassengerGrowth } from "../../../../analytics/metrics/airportOverallScore/passengerGrowth/calculatePassengerGrowth.js";
import type { Period } from "../../../../analytics/metrics/period.js";
import type { AirportSaturation } from "../../../../analytics/metrics/airportOverallScore/saturation/calculateSaturation.js";
import { getConnection } from "../../../connection.js";
import { createAirportOperationalPressure } from "./createAirportOperationalPressure.js";
import { createAirportOverallScores } from "./createAirportOverallScores.js";
import { createAirportPassengerGrowth } from "./createAirportPassengerGrowth.js";
import { createAirportSaturation } from "./createAirportSaturation.js";

/** Replaces the four tables together. If one of them fails, all four stay as they were. */
export async function saveMetricTables(
    saturationPeriod: Period,
    saturation: AirportSaturation[],
    pressure: OperationalPressure,
    growth: PassengerGrowth,
    overallScores: OverallScores
): Promise<void> {
    const connection = getConnection();

    // Nothing changes in the database file until COMMIT.
    await connection.run("BEGIN TRANSACTION");
    try {
        await createAirportSaturation(connection, saturationPeriod, saturation);
        await createAirportOperationalPressure(connection, pressure.period, pressure.airports);
        await createAirportPassengerGrowth(
            connection,
            growth.latestPeriod,
            growth.previousPeriod,
            growth.airports
        );
        await createAirportOverallScores(connection, overallScores.period, overallScores.airports);
    } catch (err) {
        await connection.run("ROLLBACK");
        throw err;
    }
    await connection.run("COMMIT");
}
