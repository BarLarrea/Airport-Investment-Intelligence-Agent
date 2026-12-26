import path from "node:path";
import { fileURLToPath } from "node:url";

// Backend root folder.
const ROOT = fileURLToPath(new URL("../..", import.meta.url));

/** Technical settings shared by the whole application. */
export const appConfig = {
    rawDataDir: path.join(ROOT, "data", "raw"),
    databaseFile: path.join(ROOT, "data", "airports.duckdb")
};
