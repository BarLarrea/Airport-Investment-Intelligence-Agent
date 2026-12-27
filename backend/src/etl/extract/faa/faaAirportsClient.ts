// FAA publishes its airport data as an ArcGIS layer, so the request here
// follows the ArcGIS REST API.

import { faaAirportsConfig } from "../../../config/sources/faaAirportsConfig.js";

/** The fields of an ArcGIS query response that are checked before saving. */
type QueryResponseStatus = {
    error?: unknown;
    exceededTransferLimit?: boolean;
};

/**
 * Fetches the FAA commercial airports and returns the response body exactly as received.
 * Throws if the request fails or the response is incomplete.
 */
export async function fetchAirportsRaw(): Promise<string> {
    const queryUrl = `${faaAirportsConfig.arcgisLayerUrl}/query`;
    const outFields = faaAirportsConfig.fields.join(",");
    const params = new URLSearchParams({
        where: faaAirportsConfig.filter,
        outFields,
        returnGeometry: "false",
        f: "json"
    });
    const timeoutSignal = AbortSignal.timeout(faaAirportsConfig.timeoutMs);

    const res = await fetch(`${queryUrl}?${params}`, { signal: timeoutSignal });
    if (!res.ok) {
        throw new Error(`FAA returned HTTP ${res.status}`);
    }

    const raw = await res.text();
    const body: QueryResponseStatus = JSON.parse(raw);

    // ArcGIS reports failures inside an HTTP 200 response.
    if (body.error) {
        throw new Error(`FAA error: ${JSON.stringify(body.error)}`);
    }
    if (body.exceededTransferLimit) {
        throw new Error("FAA returned only part of the airports");
    }
    return raw;
}
