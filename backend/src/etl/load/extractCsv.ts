import { readFile, writeFile } from "node:fs/promises";
import { unzipSync } from "fflate";

/** Extracts one CSV file from a ZIP file and saves it at `csvPath`. */
export async function extractCsv(
    zipPath: string,
    csvFileName: string,
    csvPath: string
): Promise<void> {
    const zipContent = await readFile(zipPath);

    // BTS ZIP files also hold a documentation file, so only the data file is extracted.
    const files = unzipSync(zipContent, {
        filter: (file) => file.name === csvFileName
    });
    const csvContent = files[csvFileName];
    if (!csvContent) {
        throw new Error(`${zipPath} does not contain ${csvFileName}`);
    }

    await writeFile(csvPath, csvContent);
}
