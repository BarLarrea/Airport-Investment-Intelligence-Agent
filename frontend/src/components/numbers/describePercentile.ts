// Puts a percentile into words: the percent of the ranked US airports with a lower number.

export function describePercentile(percentile: number | null | undefined): string | undefined {
    if (percentile === null || percentile === undefined) {
        return undefined;
    }
    return `above ${percentile}% of airports`;
}
