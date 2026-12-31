// The code of an airport, and a short description in small letters under it.

import styles from "./numbers.module.css";

interface AirportLabelProps {
    faaCode: string;
    /** The place or the name of the airport. */
    description: string;
}

export function AirportLabel({ faaCode, description }: AirportLabelProps) {
    // The invisible space lets a long name, such as Fayetteville/Springdale/Rogers, continue on
    // the next line after a slash.
    const breakableDescription = description.replaceAll("/", "/\u200B");

    return (
        <>
            <span className={styles.code}>{faaCode}</span>
            <span className={styles.detail}>{breakableDescription}</span>
        </>
    );
}
