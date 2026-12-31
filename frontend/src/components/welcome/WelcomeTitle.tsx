// The top of the first screen: what the agent does.

import styles from "./WelcomeTitle.module.css";

export function WelcomeTitle() {
    return (
        <div className={styles.welcome}>
            <h1 className={styles.title}>Which US airports need to grow?</h1>
            <p className={styles.description}>
                Ask about expansion, congestion, flight distances or unmet demand. The numbers are
                calculated from public FAA and BTS data, and the agent explains what they mean.
            </p>
        </div>
    );
}
