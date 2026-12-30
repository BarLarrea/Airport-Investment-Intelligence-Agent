// The message box. Enter sends the question, and Shift with Enter adds a line.

import { useEffect, useRef, useState, type KeyboardEvent, type SubmitEvent } from "react";
import { Icon } from "../shared/Icon";
import styles from "./MessageInput.module.css";

interface MessageInputProps {
    isWaiting: boolean;
    onSend: (question: string) => void;
}

export function MessageInput({ isWaiting, onSend }: MessageInputProps) {
    const [text, setText] = useState("");
    const textBox = useRef<HTMLTextAreaElement>(null);
    const canSend = text.trim() !== "" && !isWaiting;

    // Makes the box as high as its text. The largest height is in the CSS file.
    // The height also changes with the window, and when an answer opens the numbers and the
    // conversation becomes narrower.
    useEffect(() => {
        const box = textBox.current!;

        function fitHeight() {
            box.style.height = "auto";
            box.style.height = `${box.scrollHeight}px`;
        }

        fitHeight();
        window.addEventListener("resize", fitHeight);
        return () => window.removeEventListener("resize", fitHeight);
    }, [text, isWaiting]);

    // The user can write the next question as soon as the answer arrives. Not on a touch
    // screen, because there the keyboard would open and hide the answer.
    useEffect(() => {
        const hasKeyboard = window.matchMedia("(pointer: fine)").matches;
        if (!isWaiting && hasKeyboard) {
            textBox.current?.focus();
        }
    }, [isWaiting]);

    function send() {
        if (!canSend) {
            return;
        }
        onSend(text.trim());
        setText("");
    }

    function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        send();
    }

    function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
        if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            send();
        }
    }

    return (
        <form className={styles.form} onSubmit={handleSubmit}>
            <div className={styles.box}>
                <textarea
                    ref={textBox}
                    className={styles.text}
                    rows={1}
                    dir="auto"
                    placeholder="Ask about a US airport"
                    aria-label="Your question"
                    value={text}
                    onChange={(event) => setText(event.target.value)}
                    onKeyDown={handleKeyDown}
                />
                <button type="submit" className={styles.send} disabled={!canSend} aria-label="Send">
                    <Icon name="arrowUp" />
                </button>
            </div>
        </form>
    );
}
