// Answers one question of a conversation. This is the loop of the agent:
// 1. Send the earlier messages, the question and the descriptions of the tools to the model.
// 2. If the model asks for tools, run them and add their results to the conversation.
// 3. Send the conversation again, until the model writes an answer.
// 4. Save the conversation, so the next question can continue it.

import type Anthropic from "@anthropic-ai/sdk";
import { agentConfig } from "./agentConfig.js";
import { sendToClaude } from "./anthropicClient.js";
import { getMessages, saveAnsweredQuestion } from "./conversationStore.js";
import { logModelReply, logToolRun } from "./questionLog.js";
import { systemPrompt } from "./systemPrompt.js";
import { runTool, toolDefinitions } from "./tools/runTool.js";

/** The result of one tool that was used for the answer. */
export interface UsedTool {
    name: string;
    result: unknown;
}

export interface AgentAnswer {
    /** The text that the model wrote. */
    answer: string;
    /** The exact numbers behind the text, as our code calculated them. */
    usedTools: UsedTool[];
}

/** The tests replace sendToModel with a fake model. */
export async function answerQuestion(
    question: string,
    conversationId: string,
    sendToModel = sendToClaude
): Promise<AgentAnswer> {
    const messages = getMessages(conversationId);
    messages.push({ role: "user", content: question });

    const usedTools: UsedTool[] = [];
    const timeLimit = AbortSignal.timeout(agentConfig.timeLimitMs);

    for (let step = 1; step <= agentConfig.maxSteps; step++) {
        const requestTime = Date.now();
        const reply = await sendToModel({
            systemPrompt,
            messages,
            tools: toolDefinitions,
            timeLimit
        });
        logModelReply(
            conversationId,
            step,
            reply.stop_reason,
            reply.usage,
            requestTime
        );

        // The model finished, so this is the answer. It joins the conversation unchanged.
        if (reply.stop_reason === "end_turn") {
            messages.push({ role: "assistant", content: reply.content });
            saveAnsweredQuestion(conversationId, messages);
            return { answer: readText(reply.content), usedTools };
        }

        // For example, the reply was too long, or the model refused to answer.
        if (reply.stop_reason !== "tool_use") {
            throw new Error(
                `The model stopped without an answer: ${reply.stop_reason}`
            );
        }

        // The model asked for tools. Its request and our results join the conversation.
        const toolResults = await runRequestedTools(
            conversationId,
            reply.content,
            usedTools
        );
        messages.push({ role: "assistant", content: reply.content });
        messages.push({ role: "user", content: toolResults });
    }

    throw new Error(
        `The model did not answer within ${agentConfig.maxSteps} steps`
    );
}

/** Runs every tool in the reply, adds the successful ones to usedTools, and returns the results for the model. */
async function runRequestedTools(
    conversationId: string,
    replyContent: Anthropic.ContentBlock[],
    usedTools: UsedTool[]
): Promise<Anthropic.ToolResultBlockParam[]> {
    const toolResults: Anthropic.ToolResultBlockParam[] = [];

    for (const block of replyContent) {
        if (block.type !== "tool_use") {
            continue;
        }

        const toolTime = Date.now();
        const outcome = await runTool(block.name, block.input);
        logToolRun(conversationId, block.name, block.input, outcome, toolTime);

        // The id tells the model which of its requests the result belongs to.
        if (outcome.succeeded) {
            usedTools.push({ name: block.name, result: outcome.result });
            toolResults.push({
                type: "tool_result",
                tool_use_id: block.id,
                content: JSON.stringify(outcome.result),
                is_error: false
            });
        } else {
            toolResults.push({
                type: "tool_result",
                tool_use_id: block.id,
                content: outcome.mistake,
                is_error: true
            });
        }
    }

    return toolResults;
}

/** Joins the text parts of the reply, without the thinking of the model. */
function readText(replyContent: Anthropic.ContentBlock[]): string {
    let text = "";
    for (const block of replyContent) {
        if (block.type === "text") {
            text += block.text;
        }
    }
    return text;
}
