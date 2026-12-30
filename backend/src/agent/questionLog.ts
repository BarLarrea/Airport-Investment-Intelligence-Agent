// Writes the log of a question to the terminal: every reply of the model, every tool, and how the
// question ended. Each line starts with the conversation, because several can run together.
// The question and the answer themselves are not written.

import { secondsSince } from "../runStep.js";
import type { ToolOutcome } from "./tools/runTool.js";

/** The part of the model's usage report that the log shows. */
interface TokenUsage {
    input_tokens: number;
    output_tokens: number;
}

/** The stop reason tells whether the model asked for a tool, answered or was cut off. */
export function logModelReply(
    conversationId: string,
    step: number,
    stopReason: string | null,
    usage: TokenUsage,
    startTime: number
): void {
    const label = createLabel(conversationId);
    const seconds = secondsSince(startTime);
    const tokens = `${usage.input_tokens} input tokens, ${usage.output_tokens} output tokens`;
    console.log(`${label} Step ${step}: ${stopReason}, ${seconds} seconds, ${tokens}`);
}

/** Shows what the model asked for, and the reason when its input was wrong. */
export function logToolRun(
    conversationId: string,
    toolName: string,
    input: unknown,
    outcome: ToolOutcome,
    startTime: number
): void {
    const label = createLabel(conversationId);
    const seconds = secondsSince(startTime);
    const toolCall = `Tool ${toolName} ${JSON.stringify(input)}`;

    if (outcome.succeeded) {
        console.log(`${label} ${toolCall}: succeeded, ${seconds} seconds`);
        return;
    }
    // The explanation has several lines, and the log keeps one line for each tool.
    const reason = outcome.mistake.replace(/\s+/g, " ");
    console.log(`${label} ${toolCall}: wrong input, ${seconds} seconds. Reason: ${reason}`);
}

export function logAnswered(conversationId: string, startTime: number): void {
    const label = createLabel(conversationId);
    console.log(`${label} Answered in ${secondsSince(startTime)} seconds`);
}

/** Writes the full error, because the user gets only a short message without the details. */
export function logFailed(conversationId: string, startTime: number, err: unknown): void {
    const label = createLabel(conversationId);
    console.error(`${label} Not answered, failed after ${secondsSince(startTime)} seconds:`, err);
}

/** The first eight characters of the id are enough to tell the conversations apart. */
function createLabel(conversationId: string): string {
    const shortId = conversationId.slice(0, 8);
    return `[${shortId}]`;
}
