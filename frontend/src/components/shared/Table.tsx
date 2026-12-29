// A table that scrolls inside its own box when it is wide, and not the whole page.

import type { ReactNode } from "react";
import styles from "./Table.module.css";

interface TableProps {
    children: ReactNode;
}

export function Table({ children }: TableProps) {
    return (
        <div className={styles.box}>
            <table>{children}</table>
        </div>
    );
}
