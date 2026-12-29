// The code of an airport, and a short description in small letters under it.

import styles from "./numbers.module.css";

interface AirportLabelProps {
    faaCode: string;
    /** The place or the name of the airport. */
    description: string;
}

export function AirportLabel({ faaCode, description }: AirportLabelProps) {
    return (
        <>
            <span className={styles.code}>{faaCode}</span>
            <span className={styles.detail}>{description}</span>
        </>
    );
}
