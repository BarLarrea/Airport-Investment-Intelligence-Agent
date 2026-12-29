// Reads the runway closures from the clean table `faa_runway_closures`.

import { getConnection } from "../database/connection.js";

export interface RunwayClosure {
    faaCode: string;
    runways: string;
    /** The dates are written as 2026-03-30. */
    startDate: string;
    endDate: string;
    /** The delays that the FAA expected: "moderate" is 16 to 45 minutes, "high" is more. */
    expectedImpact: "moderate" | "high";
    /** "planned" when the closure had not ended when the FAA published the dates, so they can change. */
    dateStatus: "planned" | "final";
    sourceUrl: string;
}

/** Returns the closures of one airport, ordered by date. The list is empty when it has none. */
export async function findRunwayClosures(faaCode: string): Promise<RunwayClosure[]> {
    const connection = getConnection();
    const result = await connection.runAndReadAll(
        `--sql
        SELECT
            faa_code AS "faaCode",
            runways,
            start_date AS "startDate",
            end_date AS "endDate",
            expected_impact AS "expectedImpact",
            CASE WHEN are_dates_planned THEN 'planned' ELSE 'final' END AS "dateStatus",
            source_url AS "sourceUrl"
        FROM faa_runway_closures
        WHERE faa_code = $faaCode
        ORDER BY start_date
        `,
        { faaCode }
    );
    const closures = result.getRowObjectsJson();
    return closures as unknown as RunwayClosure[];
}
