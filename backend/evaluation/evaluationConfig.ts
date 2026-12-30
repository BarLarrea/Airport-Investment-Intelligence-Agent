import path from "node:path";
import { appConfig } from "../src/config/appConfig.js";

/** Settings of the evaluation. The model itself is chosen by CLAUDE_MODEL in the .env file. */
export const evaluationConfig = {
    /** Every question is asked again, because the model does not answer the same way every time. */
    runsPerQuestion: 2,

    /** Next to the database, in the data folder that is not in git. */
    reportFolder: path.join(path.dirname(appConfig.databaseFile), "evaluation")
};
