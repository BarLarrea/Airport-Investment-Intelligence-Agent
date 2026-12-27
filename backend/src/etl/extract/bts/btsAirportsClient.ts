import { btsAirportsConfig } from "../../../config/sources/btsAirportsConfig.js";
import { fetchBtsZip } from "./btsClient.js";

/** Downloads the BTS airport list, with the location of every BTS airport code, as a ZIP file. */
export async function fetchBtsAirports(): Promise<Uint8Array> {
    return fetchBtsZip({
        formUrl: btsAirportsConfig.downloadFormUrl,
        fields: btsAirportsConfig.fields,
        csvFileName: btsAirportsConfig.csvFileName,
        year: "All",
        month: "All",
        prezipped: true,
        timeoutMs: btsAirportsConfig.timeoutMs
    });
}
