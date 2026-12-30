// Calculates the metrics of all the airports and saves them in four tables:
// 1. Calculates the three scores and the overall score, with the functions in `metrics/`.
// 2. Gives the results to the repository, which replaces the four tables together.
// The server runs it on every start. `npm run metrics` also runs it, and the ETL commands run
// `npm run metrics` when they finish.

import { businessConfig } from "../../config/businessConfig.js";
import { saveMetricTables } from "../../database/metrics/airportOverallScore/writeMetricTables/writeMetricTablesRepository.js";
import { runStep } from "../../runStep.js";
import { calculateOverallScore } from "../metrics/airportOverallScore/calculateOverallScore.js";
import { calculateOperationalPressure } from "../metrics/airportOverallScore/operationalPressure/calculateOperationalPressure.js";
import { calculatePassengerGrowth } from "../metrics/airportOverallScore/passengerGrowth/calculatePassengerGrowth.js";
import { toPeriod } from "../metrics/period.js";
import { calculateSaturation } from "../metrics/airportOverallScore/saturation/calculateSaturation.js";

export async function materializeMetrics(): Promise<void> {
    const saturation = await runStep("Calculating the saturation", calculateSaturation);
    const pressure = await runStep(
        "Calculating the operational pressure",
        calculateOperationalPressure
    );
    const growth = await runStep("Calculating the passenger growth", calculatePassengerGrowth);
    const overallScores = await runStep("Calculating the overall scores", async () =>
        calculateOverallScore(saturation, pressure, growth)
    );

    const saturationPeriod = toPeriod(businessConfig.saturation.months);
    await runStep("Saving the metric tables", () =>
        saveMetricTables(saturationPeriod, saturation, pressure, growth, overallScores)
    );
}
