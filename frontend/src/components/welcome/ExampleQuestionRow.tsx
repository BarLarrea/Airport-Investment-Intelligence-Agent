// One example question. A click sends it.

import type { ExampleQuestion } from "../../config/exampleQuestions";
import { Icon } from "../shared/Icon";
import styles from "./ExampleQuestionRow.module.css";

interface ExampleQuestionRowProps {
    question: ExampleQuestion;
    onAsk: (question: string) => void;
}

export function ExampleQuestionRow({ question, onAsk }: ExampleQuestionRowProps) {
    return (
        <li className={styles.item}>
            <button type="button" className={styles.row} onClick={() => onAsk(question.text)}>
                <span className={styles.topic}>{question.topic}</span>
                <span className={styles.text}>{question.text}</span>
                <span className={styles.arrow}>
                    <Icon name="arrowUpRight" />
                </span>
            </button>
        </li>
    );
}
