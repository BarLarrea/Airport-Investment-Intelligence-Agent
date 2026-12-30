// Runs the steps of a command one by one, so that the output always shows which step
// is running, how long it took, and where the run stopped. Shared by the ETL and by the
// calculation of the metrics.

/** Prints the name of the step, runs it and returns its result. If it fails, the error names the step. */
export async function runStep<T>(name: string, step: () => Promise<T>): Promise<T> {
    console.log(`${name}...`);
    const startTime = Date.now();

    try {
        const result = await step();
        console.log(`  Done in ${secondsSince(startTime)} seconds`);
        return result;
    } catch (err) {
        const reason = describeError(err);
        throw new Error(`${name} (after ${secondsSince(startTime)} seconds)\nReason: ${reason}`, {
            cause: err
        });
    }
}

/** Explains the common network failures in plain words. Other errors keep their own message. */
export function describeError(err: unknown): string {
    if (!(err instanceof Error)) {
        return String(err);
    }
    if (err.name === "TimeoutError") {
        return "The website did not answer in time. It may be busy.";
    }
    // fetch reports every connection problem as "fetch failed", with the details in the cause.
    if (err.message === "fetch failed" && err.cause instanceof Error) {
        return `Could not connect to the website: ${err.cause.message}`;
    }
    return err.message;
}

/** Two decimal digits, because some steps take less than a second. The log of the agent also uses it. */
export function secondsSince(startTime: number): string {
    const seconds = (Date.now() - startTime) / 1000;
    return seconds.toFixed(2);
}
