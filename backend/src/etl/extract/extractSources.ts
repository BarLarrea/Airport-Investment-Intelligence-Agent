import path from "node:path";
import { businessConfig } from "../../config/businessConfig.js";
import { btsAirportsConfig } from "../../config/sources/btsAirportsConfig.js";
import { dotFaresConfig } from "../../config/sources/dotFaresConfig.js";
import { faaAirportsConfig } from "../../config/sources/faaAirportsConfig.js";
import { t100Config } from "../../config/sources/t100Config.js";
import { fetchBtsAirports } from "./bts/btsAirportsClient.js";
import { downloadOnTimeMonths } from "./bts/downloadOnTimeMonths.js";
import { fetchT100Year } from "./bts/t100Client.js";
import { fetchDotFares } from "./dot/dotFaresClient.js";
import { fetchAirportsRaw } from "./faa/faaAirportsClient.js";
import { saveRawFile } from "./saveRawFile.js";

/** Downloads all the sources and saves them as raw files. */
export async function extractSources(): Promise<void> {
    const faaAirports = await fetchAirportsRaw();
    await saveRawFile(faaAirportsConfig.rawFile, faaAirports);
    console.log("Downloaded the FAA airport list");

    const btsAirportsZip = await fetchBtsAirports();
    await saveRawFile(btsAirportsConfig.rawFile, btsAirportsZip);
    console.log("Downloaded the BTS airport list");

    const dotFares = await fetchDotFares();
    await saveRawFile(dotFaresConfig.rawFile, dotFares);
    console.log("Downloaded the DOT fares");

    // T-100 traffic is downloaded one year at a time.
    for (const year of businessConfig.trafficYears) {
        const trafficZip = await fetchT100Year(year);
        const filePath = path.join(t100Config.rawDir, `${year}.zip`);
        await saveRawFile(filePath, trafficZip);
        console.log(`Downloaded the BTS traffic of ${year}`);
    }

    await downloadOnTimeMonths();
}
