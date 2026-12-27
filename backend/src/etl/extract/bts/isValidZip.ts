import { unzipSync } from "fflate";

/** Checks that a ZIP file can be opened and holds the given data file with data in it. */
export function isValidZip(zipContent: Uint8Array, csvFileName: string): boolean {
    try {
        const files = unzipSync(zipContent, {
            filter: (file) => file.name === csvFileName
        });
        const csvContent = files[csvFileName];
        return csvContent !== undefined && csvContent.length > 0;
    } catch {
        return false;
    }
}
