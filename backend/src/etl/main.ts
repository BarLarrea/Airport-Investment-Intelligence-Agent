import { fetchAirportsRaw } from "./extract/faaAirportsClient.js";

/** The part of the FAA response that is printed here. */
type AirportsResponse = {
    features: { attributes: Record<string, string | number | null> }[];
};

try {
    // 1. Extract: FAA airports
    const raw = await fetchAirportsRaw();

    const body: AirportsResponse = JSON.parse(raw);
    const airports = body.features.map((feature) => feature.attributes);
    const firstAirport = airports[0];

    console.log(`FAA airports: ${airports.length}`);
    console.log(`FAA data effective date: ${firstAirport?.EFF_DATE ?? "unknown"}`);
    console.table(airports, ["ARPT_ID", "ARPT_NAME", "CITY", "STATE_CODE", "FAR_139_TYPE_CODE"]);
} catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`FAA airports extraction failed: ${message}`);
    process.exitCode = 1;
}
