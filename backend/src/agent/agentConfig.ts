/** Limits of the agent, so that a confused model cannot run forever and the memory does not fill up. */
export const agentConfig = {
    /** The largest number of requests to the model for one question. */
    maxSteps: 5,

    /** Time limit for the whole answer, with all its requests. */
    timeLimitMs: 120000,

    /** Conversations kept in memory. A new one above this number removes the oldest. */
    maxConversations: 100,

    /** Questions in one conversation. After that the user starts a new one. */
    maxQuestionsPerConversation: 20
};
