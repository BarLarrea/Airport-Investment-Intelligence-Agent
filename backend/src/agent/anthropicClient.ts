// Sends one request to a Claude model and returns its reply.
// The reply is either an answer, or a request to run a tool. The agent decides what to do with it.

import Anthropic from "@anthropic-ai/sdk";
import { claudeConfig } from "./claudeConfig.js";

/** What the agent supplies. The model and the length of the reply come from claudeConfig. */
export interface AgentRequest {
    /** The rules the model must follow. */
    systemPrompt: string;
    /** The conversation so far, from the first message to the last. */
    messages: Anthropic.MessageParam[];
    /** The operations the model may ask for. */
    tools: Anthropic.Tool[];
    /** Cancels the request when the time for the whole answer is over. */
    timeLimit: AbortSignal;
}

// The library sends the key with every request.
const client = new Anthropic({
    apiKey: claudeConfig.apiKey,
    timeout: claudeConfig.timeoutMs
});

export async function sendToClaude(
    agentRequest: AgentRequest
): Promise<Anthropic.Message> {
    return client.messages.create(
        {
            model: claudeConfig.model,
            max_tokens: claudeConfig.maxOutputTokens,
            system: agentRequest.systemPrompt,
            messages: agentRequest.messages,
            tools: agentRequest.tools
        },
        { signal: agentRequest.timeLimit }
    );
}
