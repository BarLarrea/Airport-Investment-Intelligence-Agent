// Receives a chat request, checks it, passes the question to the agent and returns the answer.

import type { Request, Response } from "express";
import { answerQuestion } from "../agent/answerQuestion.js";

/** Expects { "message": "..." } and returns { "answer": "...", "usedTools": [...] }. */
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

    try {
        const agentAnswer = await answerQuestion(message);
        res.json(agentAnswer);
    } catch (err) {
        console.error("The question was not answered:", err);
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
