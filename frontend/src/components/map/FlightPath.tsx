// One quiet flight over the map, from San Francisco to Boston. It is a decoration, and not data.
// The plane flies once and stops on its way. The CSS file moves it.

import styles from "./FlightPath.module.css";

// The positions are in the units of us-map.svg.
const sanFrancisco = { x: 109.1, y: 317.2 };
const boston = { x: 1143.8, y: 200.9 };
const route = `M${sanFrancisco.x} ${sanFrancisco.y}C165 -70 930 -66 ${boston.x} ${boston.y}`;

const planeShape =
    "M21 16v-2l-8-5V3.5c0-.83-.67-1.5-1.5-1.5S10 2.67 10 3.5V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z";

export function FlightPath() {
    return (
        <g className={styles.flight}>
            <defs>
                <linearGradient
                    id="trailColor"
                    gradientUnits="userSpaceOnUse"
                    x1={sanFrancisco.x}
                    x2={sanFrancisco.x + 720}
                >
                    <stop className={styles.trailStart} offset="0" />
                    <stop className={styles.trailEnd} offset="1" />
                </linearGradient>
                {/* Shows the dashes only ahead of the plane. */}
                <mask id="aheadOfPlane" maskUnits="userSpaceOnUse" y="-100" width="1300" height="600">
                    <path className={styles.ahead} d={route} pathLength="1" />
                </mask>
            </defs>

            <path className={styles.dashes} d={route} mask="url(#aheadOfPlane)" />
            <path className={styles.trail} d={route} pathLength="1" stroke="url(#trailColor)" />
            <circle className={styles.city} cx={sanFrancisco.x} cy={sanFrancisco.y} r="2.6" />
            <circle className={styles.city} cx={boston.x} cy={boston.y} r="2.6" />

            <g className={styles.plane} style={{ offsetPath: `path("${route}")` }}>
                {/* The shape points up, and a flight starts to the right. */}
                <path transform="rotate(90) scale(0.92) translate(-11.5 -12)" d={planeShape} />
            </g>
        </g>
    );
}
