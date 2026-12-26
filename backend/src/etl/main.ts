import path from "node:path";
import { businessConfig } from "../config/businessConfig.js";
import { faaAirportsConfig } from "../config/sources/faaAirportsConfig.js";
import { t100Config } from "../config/sources/t100Config.js";
import { fetchAirportsRaw } from "./extract/faaAirportsClient.js";
import { saveRawFile } from "./extract/rawStore.js";
import { fetchT100Year } from "./extract/t100Client.js";

/** The part of the FAA response that is summarized here. */
type AirportsResponse = {
    features: { attributes: { EFF_DATE?: string } }[];
};

try {
    // 1. Extract: FAA airports
    const raw = await fetchAirportsRaw();
    await saveRawFile(faaAirportsConfig.rawFile, raw);

    const body: AirportsResponse = JSON.parse(raw);
    const airportCount = body.features.length;
    const effectiveDate = body.features[0]?.attributes.EFF_DATE ?? "unknown";
    console.log(
        `Saved ${airportCount} FAA airports (effective ${effectiveDate}) to ${faaAirportsConfig.rawFile}`
    );

    // 2. Extract: T-100 traffic, one year at a time
    for (const year of businessConfig.trafficYears) {
        const zipFile = await fetchT100Year(year);
        const filePath = path.join(t100Config.rawDir, `${year}.zip`);
        await saveRawFile(filePath, zipFile);
        console.log(`Saved T-100 traffic for ${year} to ${filePath}`);
    }
} catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`Extraction failed: ${message}`);
    process.exitCode = 1;
}
