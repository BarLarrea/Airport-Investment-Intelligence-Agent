import { t100Config } from "../../../config/sources/t100Config.js";
import { fetchBtsZip } from "./btsClient.js";

/** Downloads one full year of T-100 traffic data as a ZIP file. */
export async function fetchT100Year(year: number): Promise<Uint8Array> {
    return fetchBtsZip({
        formUrl: t100Config.downloadFormUrl,
        fields: t100Config.fields,
        csvFileName: t100Config.csvFileName,
        year: String(year),
        month: "All",
        prezipped: true,
        timeoutMs: t100Config.timeoutMs
    });
}
