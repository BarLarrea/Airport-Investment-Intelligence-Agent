import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { unzipSync } from "fflate";
import { t100Config } from "../../config/sources/t100Config.js";

/** Extracts the traffic CSV of one year from its ZIP file into `targetDir`, as `<year>.csv`. */
export async function extractT100Csv(
    year: number,
    targetDir: string
): Promise<void> {
    const zipPath = path.join(t100Config.rawDir, `${year}.zip`);
    const zipContent = await readFile(zipPath);

    // The ZIP also holds a documentation file, so only the data file is extracted.
    const files = unzipSync(zipContent, {
        filter: (file) => file.name === t100Config.csvFileName
    });
    const csvContent = files[t100Config.csvFileName];
    if (!csvContent) {
        throw new Error(
            `${zipPath} does not contain ${t100Config.csvFileName}`
        );
    }

    const csvPath = path.join(targetDir, `${year}.csv`);
    await writeFile(csvPath, csvContent);
}
