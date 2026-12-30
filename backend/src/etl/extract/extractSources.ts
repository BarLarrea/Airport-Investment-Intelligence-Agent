import path from "node:path";
import { businessConfig } from "../../config/businessConfig.js";
import { runStep } from "../../runStep.js";
import { btsAirportsConfig } from "../config/btsAirportsConfig.js";
import { dotFaresConfig } from "../config/dotFaresConfig.js";
import { faaAirportsConfig } from "../config/faaAirportsConfig.js";
import { t100Config } from "../config/t100Config.js";
import { fetchBtsAirports } from "./bts/btsAirportsClient.js";
import { downloadOnTimeMonths } from "./bts/downloadOnTimeMonths.js";
import { fetchT100Year } from "./bts/t100Client.js";
import { fetchDotFares } from "./dot/dotFaresClient.js";
import { fetchAirportsRaw } from "./faa/faaAirportsClient.js";
import { saveRawFile } from "./saveRawFile.js";

/** Downloads all the sources and saves them as raw files. */
export async function extractSources(): Promise<void> {
    await runStep("Downloading the FAA airport list", async () => {
        const faaAirports = await fetchAirportsRaw();
        await saveRawFile(faaAirportsConfig.rawFile, faaAirports);
    });

    await runStep("Downloading the BTS airport list", async () => {
        const btsAirportsZip = await fetchBtsAirports();
        await saveRawFile(btsAirportsConfig.rawFile, btsAirportsZip);
    });

    await runStep("Downloading the DOT fares", async () => {
        const dotFares = await fetchDotFares();
        await saveRawFile(dotFaresConfig.rawFile, dotFares);
    });

    // T-100 traffic is downloaded one year at a time.
    for (const year of businessConfig.trafficYears) {
        await runStep(`Downloading the BTS traffic of ${year}`, async () => {
            const trafficZip = await fetchT100Year(year);
            const filePath = path.join(t100Config.rawDir, `${year}.zip`);
            await saveRawFile(filePath, trafficZip);
        });
    }

    await runStep("Downloading the BTS on-time flights", downloadOnTimeMonths);
}
