/** Settings of the Claude model that the agent uses. */
export const claudeConfig = {
    // A secret. It is written only in the .env file, and is needed only for real questions.
    apiKey: process.env.ANTHROPIC_API_KEY,

    // Chosen in the .env file. Without it, the model that made fewer mistakes in the evaluation is used.
    model: process.env.CLAUDE_MODEL ?? "claude-opus-5-6",

    // The longest reply, including the thinking of the model.
    maxOutputTokens: 16000,

    // For one attempt. The library tries again when the service is busy.
    timeoutMs: 60000
};
