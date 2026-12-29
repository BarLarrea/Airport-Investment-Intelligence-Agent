// The first screen: what the agent does, and questions that can be sent with one click.

import { exampleQuestions } from "../../config/exampleQuestions";
import { ExampleQuestionRow } from "./ExampleQuestionRow";
import styles from "./WelcomeScreen.module.css";

interface WelcomeScreenProps {
    onAsk: (question: string) => void;
}

export function WelcomeScreen({ onAsk }: WelcomeScreenProps) {
    return (
        <div className={styles.welcome}>
            <h1 className={styles.title}>Which US airports need to grow?</h1>
            <p className={styles.description}>
                Ask about expansion, congestion, flight distances or unmet demand. The numbers are
                calculated from public FAA and BTS data, and the agent explains what they mean.
            </p>

            <ul className={styles.questions} aria-label="Example questions">
                {exampleQuestions.map((question) => (
                    <ExampleQuestionRow key={question.topic} question={question} onAsk={onAsk} />
                ))}
            </ul>
        </div>
    );
}
