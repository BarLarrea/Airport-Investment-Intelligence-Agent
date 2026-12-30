// Asks the agent one question with the real model. Keeps, together with the answer, the details
// that the agent does not return: the tools that the model asked for, the tokens and the time.

import { answerQuestion, type UsedTool } from "../src/agent/answerQuestion.js";
import {
    sendToClaude,
    type AgentRequest
} from "../src/agent/anthropicClient.js";
import { describeError, secondsSince } from "../src/runStep.js";

export interface AskedQuestion {
    /** Missing when the question failed. */
    answer?: string;
    /** The reason, when the question failed. */
    failure?: string;
    /** The tools that ran successfully, with their results. */
    usedTools: UsedTool[];
    /** Every tool that the model asked for with its input, also when the input was wrong. */
    requestedTools: string[];
    inputTokens: number;
    outputTokens: number;
    /** How many times the model was called. The agent stops at agentConfig.maxSteps. */
    requests: number;
    seconds: string;
}

/** A failure is returned and not thrown, so the evaluation continues with the other questions. */
export async function askQuestion(
    questionText: string,
    conversationId: string
): Promise<AskedQuestion> {
    const requestedTools: string[] = [];
    let requests = 0;
    let inputTokens = 0;
    let outputTokens = 0;

    // The agent calls this function for every request, instead of calling the model directly.
    const sendAndRecord = async (agentRequest: AgentRequest) => {
        requests += 1;
        const reply = await sendToClaude(agentRequest);
        inputTokens += reply.usage.input_tokens;
        outputTokens += reply.usage.output_tokens;
        for (const block of reply.content) {
            if (block.type === "tool_use") {
                requestedTools.push(
                    `${block.name} ${JSON.stringify(block.input)}`
                );
            }
        }
        return reply;
    };

    const startTime = Date.now();
    try {
        const result = await answerQuestion(
            questionText,
            conversationId,
            sendAndRecord
        );
        const seconds = secondsSince(startTime);
        return {
            answer: result.answer,
            usedTools: result.usedTools,
            requestedTools,
            inputTokens,
            outputTokens,
            requests,
            seconds
        };
    } catch (err) {
        const failure = describeError(err);
        const seconds = secondsSince(startTime);
        return {
            failure,
            usedTools: [],
            requestedTools,
            inputTokens,
            outputTokens,
            requests,
            seconds
        };
    }
}
