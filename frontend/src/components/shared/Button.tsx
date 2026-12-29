// A button with an icon and a text, such as "New conversation" and "Try again".

import styles from "./Button.module.css";
import { Icon } from "./Icon";
import type { ComponentProps } from "react";

interface ButtonProps {
    icon: ComponentProps<typeof Icon>["name"];
    label: string;
    onClick: () => void;
}

export function Button({ icon, label, onClick }: ButtonProps) {
    return (
        <button type="button" className={styles.button} onClick={onClick}>
            <Icon name={icon} />
            <span>{label}</span>
        </button>
    );
}
