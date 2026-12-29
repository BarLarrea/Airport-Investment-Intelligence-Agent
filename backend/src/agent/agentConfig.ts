/** Limits of one answer, so that a confused model cannot run forever. */
export const agentConfig = {
    /** The largest number of requests to the model for one question. */
    maxSteps: 5,

    /** Time limit for the whole answer, with all its requests. */
    timeLimitMs: 120000
};
