// FAA publishes its airport data as an ArcGIS layer, so the request here
// follows the ArcGIS REST API.

import { appConfig } from "../../config/appConfig.js";
import { businessConfig } from "../../config/businessConfig.js";
import { dataSources } from "../../config/dataSources.js";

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
    const queryUrl = `${dataSources.faaFacilities.arcgisLayerUrl}/query`;
    const outFields = businessConfig.faaFacilities.fields.join(",");
    const params = new URLSearchParams({
        where: businessConfig.faaFacilities.filter,
        outFields,
        returnGeometry: "false",
        f: "json"
    });
    const timeoutSignal = AbortSignal.timeout(appConfig.httpTimeoutMs);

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
