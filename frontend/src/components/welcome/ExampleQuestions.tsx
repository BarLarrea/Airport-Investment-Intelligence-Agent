// The bottom of the first screen: questions that can be sent with one click.

import { exampleQuestions } from "../../config/exampleQuestions";
import styles from "./ExampleQuestions.module.css";

interface ExampleQuestionsProps {
    onAsk: (question: string) => void;
}

export function ExampleQuestions({ onAsk }: ExampleQuestionsProps) {
    return (
        <ul className={styles.questions} aria-label="Example questions">
            {exampleQuestions.map(({ topic, text }) => (
                <li key={topic}>
                    <button type="button" className={styles.question} onClick={() => onAsk(text)}>
                        <span className={styles.topic}>{topic}</span>
                        <span>{text}</span>
                    </button>
                </li>
            ))}
        </ul>
    );
}
