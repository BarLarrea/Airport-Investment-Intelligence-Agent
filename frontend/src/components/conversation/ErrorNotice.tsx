// Shown when the last question was not answered, with the one action that can help.

import type { ChatError } from "../../api/sendMessage";
import { Button } from "../shared/Button";
import styles from "./ErrorNotice.module.css";

interface ErrorNoticeProps {
    error: ChatError;
    onRetry: () => void;
    onStartOver: () => void;
}

export function ErrorNotice({ error, onRetry, onStartOver }: ErrorNoticeProps) {
    const { message, needsNewConversation } = error;

    return (
        <div className={styles.notice} role="alert">
            <p>{message}</p>
            {needsNewConversation && (
                <Button icon="plus" label="New conversation" onClick={onStartOver} />
            )}
            {!needsNewConversation && <Button icon="retry" label="Try again" onClick={onRetry} />}
        </div>
    );
}
