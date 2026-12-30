// One answer of the agent: the text of the model, and the way to the exact numbers behind it.
// On a wide screen a button opens the numbers next to the conversation. On a narrow screen there
// is no room for that, so the numbers are under the text.

import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { Answer } from "../../hooks/useConversation";
import { useWideScreen } from "../../hooks/useWideScreen";
import { ExactNumbers } from "../numbers/ExactNumbers";
import { Table } from "../shared/Table";
import styles from "./AgentMessage.module.css";

interface AgentMessageProps {
    answer: Answer;
    /** The numbers of this answer are the ones next to the conversation. */
    isOpen: boolean;
    onOpen: () => void;
}

export function AgentMessage({ answer, isOpen, onOpen }: AgentMessageProps) {
    const { text, usedTools } = answer;
    const isWide = useWideScreen();
    const hasNumbers = usedTools.length > 0;

    // The text is written in Markdown, with headings, lists and tables.
    return (
        <article className={styles.message}>
            <div className={styles.bubble}>
                <div className={styles.text} dir="auto">
                    <Markdown
                        remarkPlugins={[remarkGfm]}
                        components={{ table: ({ children }) => <Table>{children}</Table> }}
                    >
                        {text}
                    </Markdown>
                </div>
                {hasNumbers && isWide && (
                    <button
                        type="button"
                        className={styles.open}
                        aria-current={isOpen}
                        onClick={onOpen}
                    >
                        {isOpen ? "Exact numbers are open" : "Show exact numbers"}
                    </button>
                )}
            </div>
            {hasNumbers && !isWide && (
                <div className={styles.numbers} data-theme="dark">
                    <ExactNumbers usedTools={usedTools} />
                </div>
            )}
        </article>
    );
}
