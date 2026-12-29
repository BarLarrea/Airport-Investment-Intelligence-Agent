import path from "node:path";
import { fileURLToPath } from "node:url";

// Backend root folder.
const ROOT = fileURLToPath(new URL("../..", import.meta.url));

/** Technical settings shared by the whole application. */
export const appConfig = {
    // Chosen in the .env file. Values from there are always text.
    port: Number(process.env.PORT ?? 3000),
    rawDataDir: path.join(ROOT, "data", "raw"),
    // Files that are written by hand and kept in git, unlike the downloaded ones.
    manualDataDir: path.join(ROOT, "manual-data"),
    databaseFile: path.join(ROOT, "data", "airports.duckdb")
};
