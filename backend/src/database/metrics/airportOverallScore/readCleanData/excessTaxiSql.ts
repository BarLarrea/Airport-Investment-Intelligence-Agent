// The SQL query of `calculateExcessTaxi`, one row per airport. The taxi times and the
// baselines come from the shared steps in `flightsSql.ts`, and here they are averaged
// for each direction.
// The names that start with $ are filled from `businessConfig`.

import { flightsSql, taxiMovementsSql } from "../../../flightsSql.js";

export const excessTaxiSql = `--sql
    WITH ${flightsSql}, ${taxiMovementsSql}
    SELECT
        faa_code,
        CAST(ANY_VALUE(baseline) FILTER (direction = 'in') AS INTEGER) AS in_baseline,
        AVG(excess) FILTER (direction = 'in') AS in_excess,
        CAST(COUNT(*) FILTER (direction = 'in') AS INTEGER) AS in_movements,
        CAST(ANY_VALUE(baseline) FILTER (direction = 'out') AS INTEGER) AS out_baseline,
        AVG(excess) FILTER (direction = 'out') AS out_excess,
        CAST(COUNT(*) FILTER (direction = 'out') AS INTEGER) AS out_movements,
        -- Empty (NULL) when one of the directions is missing.
        (in_excess + out_excess) / 2 AS excess
    FROM airports
    LEFT JOIN excess_movements USING (faa_code)
    GROUP BY faa_code
    ORDER BY faa_code
`;
