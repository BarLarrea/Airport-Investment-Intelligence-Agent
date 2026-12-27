// Downloads the BTS on-time data (Marketing Carrier On-Time Performance), one month per file.
// Each row is one flight inside the US by a large US airline (no international flights), with:
// - the route, the carrier and the date
// - the scheduled and actual departure and arrival times
// - the delays, the taxi times, and whether the flight was cancelled or diverted
// - the cause of the delay, for flights that arrived at least 15 minutes late
// It is used to measure delays and congestion at each airport.

import { onTimeConfig } from "../../../config/sources/onTimeConfig.js";
import { fetchBtsZip } from "./btsClient.js";

/** Downloads one month of flights as a ZIP file. The month is written as "2026-08". */
export async function fetchOnTimeMonth(yearMonth: string): Promise<Uint8Array> {
    const [year = "", month = ""] = yearMonth.split("-");
    return fetchBtsZip({
        formUrl: onTimeConfig.downloadFormUrl,
        fields: onTimeConfig.fields,
        csvFileName: onTimeConfig.csvFileName,
        year,
        month: String(Number(month)),
        prezipped: false,
        timeoutMs: onTimeConfig.timeoutMs
    });
}
