// Shown while the agent works on the answer. The lights run like the lights of a runway.

import styles from "./WaitingNotice.module.css";

export function WaitingNotice() {
    return (
        <div className={styles.notice}>
            <span className={styles.lights} aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
            </span>
            Checking the data
        </div>
    );
}
