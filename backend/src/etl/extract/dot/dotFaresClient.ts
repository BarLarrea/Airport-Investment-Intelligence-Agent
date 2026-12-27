// Downloads the average fares published by the US Department of Transportation (DOT).
// Each row is one pair of airports in one quarter: the average fare, the passengers
// per day and the distance. Both directions of the route are counted together.
// Only routes that touch a city with several airports are included, such as San Francisco.
// The fares support the explanation of demand. They are not part of the airport score.

import { businessConfig } from "../../../config/businessConfig.js";
import { dotFaresConfig } from "../../../config/sources/dotFaresConfig.js";

/**
 * Fetches the fares of the traffic years and returns the response body exactly as received.
 * Throws if the request fails or the response is empty or incomplete.
 */
export async function fetchDotFares(): Promise<string> {
    const firstYear = Math.min(...businessConfig.trafficYears);
    const params = new URLSearchParams({
        $select: dotFaresConfig.fields.join(","),
        $where: `year >= ${firstYear}`,
        $limit: String(dotFaresConfig.maxRows)
    });
    const timeoutSignal = AbortSignal.timeout(dotFaresConfig.timeoutMs);

    const res = await fetch(`${dotFaresConfig.apiUrl}?${params}`, { signal: timeoutSignal });
    if (!res.ok) {
        throw new Error(`DOT returned HTTP ${res.status}`);
    }

    const raw = await res.text();
    const rows: unknown = JSON.parse(raw);

    if (!Array.isArray(rows) || rows.length === 0) {
        throw new Error("DOT returned no fares");
    }
    // A full response means there may be more rows that were cut off.
    if (rows.length >= dotFaresConfig.maxRows) {
        throw new Error("DOT may have returned only part of the fares");
    }
    return raw;
}
