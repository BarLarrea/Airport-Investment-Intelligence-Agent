import { mkdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Saves a raw source response to filePath, replacing any previous version.
 * Writes to a temporary file first, so a failed write never replaces a good file.
 */
export async function saveRawFile(filePath: string, content: string | Uint8Array): Promise<void> {
    const dir = path.dirname(filePath);
    const tempPath = `${filePath}.tmp`;

    await mkdir(dir, { recursive: true });
    await writeFile(tempPath, content);
    await rename(tempPath, filePath);
}
