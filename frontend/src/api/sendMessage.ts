// Sends one question to the backend and returns its answer.

import type { UsedTool } from "./usedTools";

export interface ChatReply {
    /** Sent back with the next question, so that the agent remembers the conversation. */
    conversationId: string;
    /** The answer, written in Markdown. */
    answer: string;
    /** The exact numbers behind the answer. Empty when no numbers were needed. */
    usedTools: UsedTool[];
}

/** A failure that the user can read. */
export class ChatError extends Error {
    /** True when this conversation cannot continue, so sending the question again will not help. */
    needsNewConversation: boolean;

    constructor(message: string, needsNewConversation: boolean) {
        super(message);
        this.needsNewConversation = needsNewConversation;
    }
}

const unavailableMessage =
    "The server is not available. Check that it is running, and try again.";

/** The conversation id is null for the first question. Throws a ChatError when there is no answer. */
export async function sendMessage(
    message: string,
    conversationId: string | null,
    signal: AbortSignal
): Promise<ChatReply> {
    const body = { message, conversationId: conversationId ?? undefined };

    let response: Response;
    try {
        response = await fetch("/api/chat", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body),
            signal
        });
    } catch {
        throw new ChatError(unavailableMessage, false);
    }

    const reply = await readJson(response);
    if (response.ok && reply !== null) {
        return reply;
    }

    // The conversation was not found (404), or it is too long (409).
    const needsNewConversation = response.status === 404 || response.status === 409;
    const errorMessage = reply?.error ?? unavailableMessage;
    throw new ChatError(errorMessage, needsNewConversation);
}

/** Returns null when the body is not JSON, which happens when the backend is not running. */
async function readJson(response: Response): Promise<any> {
    try {
        return await response.json();
    } catch {
        return null;
    }
}
