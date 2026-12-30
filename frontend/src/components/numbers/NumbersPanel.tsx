// The right side of a wide screen: the exact numbers of one answer, under the question they belong to.

import { useEffect, useRef } from "react";
import type { Answer } from "../../hooks/useConversation";
import { ExactNumbers } from "./ExactNumbers";
import styles from "./NumbersPanel.module.css";

interface NumbersPanelProps {
    answer: Answer;
}

export function NumbersPanel({ answer }: NumbersPanelProps) {
    const panel = useRef<HTMLElement>(null);

    // The numbers of every answer are read from their beginning.
    useEffect(() => {
        panel.current!.scrollTop = 0;
    }, [answer]);

    // With tabIndex the panel can also be scrolled with the keyboard.
    return (
        <aside
            ref={panel}
            className={styles.panel}
            data-theme="dark"
            aria-label="Numbers behind the answer"
            tabIndex={0}
        >
            <p className={styles.question} dir="auto">
                <span>{answer.question}</span>
            </p>
            <ExactNumbers usedTools={answer.usedTools} />
        </aside>
    );
}
