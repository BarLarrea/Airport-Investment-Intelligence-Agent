import path from "node:path";
import { fileURLToPath } from "node:url";

// Backend root folder.
const ROOT = fileURLToPath(new URL("../..", import.meta.url));

/** Technical settings: HTTP timeout and file paths. */
export const appConfig = {
    httpTimeoutMs: 30000,

    faaAirportsRawFile: path.join(ROOT, "data", "raw", "faa", "airports.json")
};
