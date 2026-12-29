// One question of the user.

import type { Ref } from "react";
import styles from "./UserMessage.module.css";

interface UserMessageProps {
    text: string;
    ref?: Ref<HTMLDivElement> | undefined;
}

export function UserMessage({ text, ref }: UserMessageProps) {
    // With dir="auto" the browser finds the direction of the text, so Hebrew starts at the right.
    return (
        <div ref={ref} className={styles.message} dir="auto">
            {text}
        </div>
    );
}
