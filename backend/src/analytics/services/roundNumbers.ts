/**
 * Returns a copy of the result with every number rounded to two decimal digits.
 * The services call it last, after the scores and the ranking were calculated with the
 * full numbers, so the rounding never changes the ranking.
 */
export function roundNumbers<T>(result: T): T {
    const roundedJson = JSON.stringify(result, (_key, value) => {
        if (typeof value !== "number") {
            return value;
        }
        // A small share, such as 0.049%, needs one more digit. Otherwise it looks like 0.05%.
        if (Math.abs(value) < 1) {
            return Math.round(value * 1000) / 1000;
        }
        return Math.round(value * 100) / 100;
    });
    return JSON.parse(roundedJson);
}
