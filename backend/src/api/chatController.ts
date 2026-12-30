// Receives a chat request, checks it, passes the question to the agent and returns the answer.

import type { Request, Response } from "express";
import { answerQuestion } from "../agent/answerQuestion.js";
import {
    conversationExists,
    isConversationFull,
    startConversation
} from "../agent/conversationStore.js";
import { logAnswered, logFailed } from "../agent/questionLog.js";

/**
 * Expects { "message": "...", "conversationId": "..." }.
 * Returns { "conversationId": "...", "answer": "...", "usedTools": [...] }.
 * The first question comes without a conversationId. A follow-up sends the one that was returned.
 */
export async function answerChatMessage(
    req: Request,
    res: Response
): Promise<void> {
    const message = req.body?.message;

    if (!isValidMessage(message)) {
        res.status(400).json({
            error: "The message must be a text that is not empty."
        });
        return;
    }

    let conversationId = req.body.conversationId;
    if (conversationId === undefined) {
        conversationId = startConversation();
    }
    if (!conversationExists(conversationId)) {
        res.status(404).json({
            error: "The conversation was not found. Please start a new one."
        });
        return;
    }
    if (isConversationFull(conversationId)) {
        res.status(409).json({
            error: "The conversation is too long. Please start a new one."
        });
        return;
    }

    const startTime = Date.now();
    try {
        const agentAnswer = await answerQuestion(message, conversationId);
        logAnswered(conversationId, startTime);
        res.json({ conversationId, ...agentAnswer });
    } catch (err) {
        logFailed(conversationId, startTime, err);
        res.status(500).json({
            error: "The question could not be answered. Please try again."
        });
    }
}

/** A valid message is a text that is not empty. */
function isValidMessage(message: unknown): boolean {
    if (typeof message !== "string") {
        return false;
    }
    if (message.trim() === "") {
        return false;
    }
    return true;
}
