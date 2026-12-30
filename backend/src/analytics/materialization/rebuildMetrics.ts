// The command `npm run metrics`: calculates the metrics again from the clean tables that
// are already in the database. It does not download, load or clean any data.

import { writeToDatabase } from "../../database/connection.js";
import { materializeMetrics } from "./materializeMetrics.js";

try {
    await writeToDatabase(materializeMetrics);
    console.log("The metric tables are ready.");
} catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`\nThe metrics failed at: ${message}`);
    console.error("The metric tables were not changed.");
    process.exitCode = 1;
}
