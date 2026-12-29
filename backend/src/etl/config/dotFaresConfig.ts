import path from "node:path";
import { appConfig } from "../../config/appConfig.js";

/** Settings of the DOT fares source (Consumer Airfare Report, Table 1a). */
export const dotFaresConfig = {
    apiUrl: "https://data.transportation.gov/resource/tfrh-tu9e.json",

    /** Columns to request from the DOT table. */
    fields: [
        "year",
        "quarter",
        "airport_1",
        "airport_2",
        "nsmiles",
        "passengers",
        "fare"
    ],

    /** Most rows one request may return. Two and a half years are about 20,000 rows. */
    maxRows: 50000,

    timeoutMs: 60000,
    rawFile: path.join(appConfig.rawDataDir, "dot", "fares.json")
};
