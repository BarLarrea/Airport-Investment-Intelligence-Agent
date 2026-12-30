import {
    calculateOverallScore,
    type OverallScores
} from "../src/analytics/metrics/airportOverallScore/calculateOverallScore.js";
import { calculateOperationalPressure } from "../src/analytics/metrics/airportOverallScore/operationalPressure/calculateOperationalPressure.js";
import { calculatePassengerGrowth } from "../src/analytics/metrics/airportOverallScore/passengerGrowth/calculatePassengerGrowth.js";
import { calculateSaturation } from "../src/analytics/metrics/airportOverallScore/saturation/calculateSaturation.js";

/** Calculates the three scores from the clean tables of the test, and combines them. */
export async function calculateOverallScoreFromTables(): Promise<OverallScores> {
    const saturation = await calculateSaturation();
    const pressure = await calculateOperationalPressure();
    const growth = await calculatePassengerGrowth();
    return calculateOverallScore(saturation, pressure, growth);
}
