import path from "node:path";
import { appConfig } from "../../config/appConfig.js";

/**
 * Settings of the runway closures. The FAA publishes them only as text inside a PDF, its
 * quarterly Airport Construction Impact Report, so the file is written by hand. Each row
 * holds the date of the report and a link to the page it was taken from.
 *
 * A closure is in the file when all of these are true:
 * - The runway is closed day and night, and not only at night or on weekends.
 * - The report gives clear dates, in the months of the analysis or after them. A later
 *   closure does not explain the delays in our data, but it shows a limit that is coming.
 * - The FAA expects it to reduce the capacity of the airport (impact Y or R).
 */
export const faaRunwayClosuresConfig = {
    rawFile: path.join(appConfig.manualDataDir, "faa_runway_closures.csv")
};
