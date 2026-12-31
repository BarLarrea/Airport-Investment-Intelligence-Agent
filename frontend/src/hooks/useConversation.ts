// Holds the conversation: the messages, the question that waits for an answer, the last error,
// and the answer whose exact numbers are open.

import { useRef, useState } from "react";
import { ChatError, sendMessage } from "../api/sendMessage";
import type { UsedTool } from "../api/usedTools";

export interface Answer {
    author: "agent";
    /** The question of the user. The page shows it above the exact numbers. */
    question: string;
    text: string;
    usedTools: UsedTool[];
}

export type Message = { author: "user"; text: string } | Answer;

export interface Conversation {
    messages: Message[];
    isWaiting: boolean;
    /** The last question was not answered. Null when there is no error. */
    error: ChatError | null;
    /** The answer whose exact numbers are open. Null when no numbers are open. */
    openAnswer: Answer | null;
    openNumbers: (answer: Answer) => void;
    closeNumbers: () => void;
    ask: (question: string) => void;
    /** Sends the last question again, after an error. */
    retry: () => void;
    startOver: () => void;
}

export function useConversation(): Conversation {
    const [messages, setMessages] = useState<Message[]>([]);
    const [isWaiting, setIsWaiting] = useState(false);
    const [error, setError] = useState<ChatError | null>(null);
    const [openAnswer, setOpenAnswer] = useState<Answer | null>(null);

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
            const answer: Answer = {
                author: "agent",
                question,
                text: reply.answer,
                usedTools: reply.usedTools
            };
            setMessages((previous) => [...previous, answer]);
            // After an answer without numbers, the last numbers stay open.
            if (answer.usedTools.length > 0) {
                setOpenAnswer(answer);
            }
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
        setOpenAnswer(null);
        setError(null);
        setIsWaiting(false);
    }

    return {
        messages,
        isWaiting,
        error,
        openAnswer,
        openNumbers: setOpenAnswer,
        closeNumbers: () => setOpenAnswer(null),
        ask,
        retry,
        startOver
    };
}
