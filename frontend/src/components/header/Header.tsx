// The top of the page: the name of the product, and a button that starts a new conversation.

import { Button } from "../shared/Button";
import styles from "./Header.module.css";

interface HeaderProps {
    canStartOver: boolean;
    onStartOver: () => void;
}

export function Header({ canStartOver, onStartOver }: HeaderProps) {
    return (
        <header className={styles.header}>
            <div className={styles.product}>
                <img className={styles.logo} src="/favicon.svg" alt="" />
                <span>Airport Investment Intelligence</span>
            </div>
            {canStartOver && <Button icon="plus" label="New conversation" onClick={onStartOver} />}
        </header>
    );
}
