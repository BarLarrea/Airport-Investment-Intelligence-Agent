// Holds the conversation: the messages, the question that waits for an answer, and the last error.

import { useRef, useState } from "react";
import { ChatError, sendMessage } from "../api/sendMessage";
import type { UsedTool } from "../api/usedTools";

export type Message =
    | { author: "user"; text: string }
    | { author: "agent"; text: string; usedTools: UsedTool[] };

export interface Conversation {
    messages: Message[];
    isWaiting: boolean;
    /** The last question was not answered. Null when there is no error. */
    error: ChatError | null;
    ask: (question: string) => void;
    /** Sends the last question again, after an error. */
    retry: () => void;
    startOver: () => void;
}

export function useConversation(): Conversation {
    const [messages, setMessages] = useState<Message[]>([]);
    const [isWaiting, setIsWaiting] = useState(false);
    const [error, setError] = useState<ChatError | null>(null);

    // These do not change what is on the screen, so they are not part of the state.
    const conversationId = useRef<string | null>(null);
    const currentRequest = useRef<AbortController | null>(null);

    async function requestAnswer(question: string) {
        const request = new AbortController();
        currentRequest.current = request;
        setError(null);
        setIsWaiting(true);

        try {
            const reply = await sendMessage(
                question,
                conversationId.current,
                request.signal
            );
            // The user started over while waiting, so this answer belongs to the old conversation.
            if (request.signal.aborted) {
                return;
            }
            conversationId.current = reply.conversationId;
            setMessages((previous) => [
                ...previous,
                { author: "agent", text: reply.answer, usedTools: reply.usedTools }
            ]);
        } catch (err) {
            if (request.signal.aborted) {
                return;
            }
            setError(err as ChatError);
        }
        setIsWaiting(false);
    }

    function ask(question: string) {
        setMessages((previous) => [
            ...previous,
            { author: "user", text: question }
        ]);
        requestAnswer(question);
    }

    function retry() {
        const lastMessage = messages.at(-1);
        if (lastMessage !== undefined) {
            requestAnswer(lastMessage.text);
        }
    }

    function startOver() {
        currentRequest.current?.abort();
        conversationId.current = null;
        setMessages([]);
        setError(null);
        setIsWaiting(false);
    }

    return { messages, isWaiting, error, ask, retry, startOver };
}
