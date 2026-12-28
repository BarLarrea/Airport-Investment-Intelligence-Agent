// Receives a chat request, checks it, and returns the answer.

import type { Request, Response } from "express";

/** Expects { "message": "..." } and returns { "answer": "..." }. */
export function answerChatMessage(req: Request, res: Response): void {
    // The body is undefined when the request has no JSON.
    const message: unknown = req.body?.message;

    if (typeof message !== "string" || message.trim() === "") {
        res.status(400).json({
            error: "The message must be a text that is not empty."
        });
        return;
    }

    // A fixed answer, until the agent is connected.
    res.json({ answer: "The agent is not connected yet." });
}
