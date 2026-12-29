/**
 * Returns the percent of the scores that are lower than this score, from 0 to 99.
 * For example, 88 means that the airport scored higher than 88% of the airports.
 * Returns null when there is no score, or nothing to compare it with.
 */
export function calculatePercentile(
    score: number | null,
    comparedScores: (number | null)[]
): number | null {
    if (score === null) {
        return null;
    }

    let knownScores = 0;
    let lowerScores = 0;
    for (const comparedScore of comparedScores) {
        if (comparedScore === null) {
            continue;
        }
        knownScores += 1;
        if (comparedScore < score) {
            lowerScores += 1;
        }
    }

    if (knownScores === 0) {
        return null;
    }
    // Rounded down, so the first airport is never "higher than 100%", which includes itself.
    return Math.floor((100 * lowerScores) / knownScores);
}
