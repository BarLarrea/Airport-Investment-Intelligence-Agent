// The conversation: the questions, the answers, and what happens to the last question.

import { useEffect, useRef } from "react";
import type { Conversation } from "../../hooks/useConversation";
import { AgentMessage } from "./AgentMessage";
import { ErrorNotice } from "./ErrorNotice";
import styles from "./MessageList.module.css";
import { UserMessage } from "./UserMessage";
import { WaitingNotice } from "./WaitingNotice";

interface MessageListProps {
    conversation: Conversation;
}

export function MessageList({ conversation }: MessageListProps) {
    const { messages, isWaiting, error, openAnswer, openNumbers, retry, startOver } = conversation;
    const lastQuestion = useRef<HTMLDivElement>(null);

    // Shows the last question at the top, so a long answer is read from its beginning.
    useEffect(() => {
        lastQuestion.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, [messages.length]);

    const lastQuestionIndex = messages.findLastIndex((message) => message.author === "user");

    return (
        <div className={styles.scroll}>
            <div className={styles.list} role="log" aria-live="polite">
                {messages.map((message, index) => {
                    if (message.author === "agent") {
                        return (
                            <AgentMessage
                                key={index}
                                answer={message}
                                isOpen={message === openAnswer}
                                onOpen={() => openNumbers(message)}
                            />
                        );
                    }
                    const isLast = index === lastQuestionIndex;
                    return (
                        <UserMessage
                            key={index}
                            text={message.text}
                            ref={isLast ? lastQuestion : undefined}
                        />
                    );
                })}
                {isWaiting && <WaitingNotice />}
                {error !== null && <ErrorNotice error={error} onRetry={retry} onStartOver={startOver} />}
            </div>
        </div>
    );
}
