import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { businessConfig } from "../../../config/businessConfig.js";
import { onTimeConfig } from "../../../config/sources/onTimeConfig.js";
import { saveRawFile } from "../saveRawFile.js";
import { isValidZip } from "./isValidZip.js";
import { fetchOnTimeMonth } from "./onTimeClient.js";

/**
 * Downloads all the configured months of flights, several at a time. Months that
 * already have a valid file are skipped, so a failed run can simply be repeated.
 */
export async function downloadOnTimeMonths(): Promise<void> {
    const waitingMonths = [...businessConfig.onTimeMonths];
    const failures: string[] = [];

    // Each worker takes the next waiting month until none are left.
    async function runWorker(): Promise<void> {
        let yearMonth = waitingMonths.shift();
        while (yearMonth !== undefined) {
            try {
                await downloadMonth(yearMonth);
            } catch (err) {
                const message = err instanceof Error ? err.message : String(err);
                failures.push(`${yearMonth}: ${message}`);
            }
            yearMonth = waitingMonths.shift();
        }
    }

    const workers = Array.from({ length: onTimeConfig.parallelDownloads }, runWorker);
    await Promise.all(workers);

    if (failures.length > 0) {
        throw new Error(`Some on-time months were not downloaded:\n${failures.join("\n")}`);
    }
}

async function downloadMonth(yearMonth: string): Promise<void> {
    const filePath = path.join(onTimeConfig.rawDir, `${yearMonth}.zip`);

    if (existsSync(filePath)) {
        const savedZip = await readFile(filePath);
        if (isValidZip(savedZip, onTimeConfig.csvFileName)) {
            console.log(`Kept the existing on-time file of ${yearMonth}`);
            return;
        }
    }

    const zipFile = await fetchOnTimeMonth(yearMonth);
    await saveRawFile(filePath, zipFile);
    console.log(`Downloaded the on-time flights of ${yearMonth}`);
}
