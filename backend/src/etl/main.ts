import { faaAirportsConfig } from "../config/sources/faaAirportsConfig.js";
import { fetchAirportsRaw } from "./extract/faaAirportsClient.js";
import { saveRawFile } from "./extract/rawStore.js";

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
} catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`FAA airports extraction failed: ${message}`);
    process.exitCode = 1;
}
