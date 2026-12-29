// One answer of the agent: the text of the model, and the exact numbers behind it.
// The text is written in Markdown, with headings, lists and tables.

import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type { UsedTool } from "../../api/usedTools";
import { ExactNumbers } from "../numbers/ExactNumbers";
import { Table } from "../shared/Table";
import styles from "./AgentMessage.module.css";

interface AgentMessageProps {
    text: string;
    usedTools: UsedTool[];
}

export function AgentMessage({ text, usedTools }: AgentMessageProps) {
    return (
        <article className={styles.message}>
            <div className={styles.text} dir="auto">
                <Markdown
                    remarkPlugins={[remarkGfm]}
                    components={{ table: ({ children }) => <Table>{children}</Table> }}
                >
                    {text}
                </Markdown>
            </div>
            {usedTools.length > 0 && <ExactNumbers usedTools={usedTools} />}
        </article>
    );
}
