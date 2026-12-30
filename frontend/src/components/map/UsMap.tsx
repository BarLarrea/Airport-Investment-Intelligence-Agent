// A pale map of the US behind the chat. It is a decoration, and it shows no data.

import { FlightPath } from "./FlightPath";
import styles from "./UsMap.module.css";

interface UsMapProps {
    showsFlight: boolean;
}

export function UsMap({ showsFlight }: UsMapProps) {
    return (
        <svg className={styles.map} viewBox="0 0 1200 740" aria-hidden="true">
            <image href="/us-map.svg" width="1200" height="740" />
            {showsFlight && <FlightPath />}
        </svg>
    );
}
