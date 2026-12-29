import type { DuckDBConnection } from "@duckdb/node-api";
import { businessConfig } from "../config/businessConfig.js";

/** Each query counts the rows that have the problem. Zero means the data is valid. */
const checks = [
    {
        problem: "raw_faa_airports: rows without an airport code",
        query: "SELECT count(*) FROM raw_faa_airports WHERE ARPT_ID IS NULL OR ARPT_ID = ''"
    },
    {
        problem: "raw_faa_airports: airport codes that appear more than once",
        query: `--sql
            SELECT count(*) FROM (
                SELECT ARPT_ID FROM raw_faa_airports GROUP BY ARPT_ID HAVING count(*) > 1
            )`
    },
    {
        problem: "raw_faa_runway_closures: airport codes that are not in the FAA airport list",
        query: `--sql
            SELECT count(*) FROM raw_faa_runway_closures
            WHERE airport IS NULL OR airport NOT IN (SELECT ARPT_ID FROM raw_faa_airports)`
    },
    {
        problem: "raw_faa_runway_closures: rows without two dates in the right order",
        query: `--sql
            SELECT count(*) FROM raw_faa_runway_closures
            WHERE start_date IS NULL OR end_date IS NULL OR end_date < start_date`
    },
    {
        problem: "raw_faa_runway_closures: rows without a report date and a link",
        query: `--sql
            SELECT count(*) FROM raw_faa_runway_closures
            WHERE report_date IS NULL OR source_url IS NULL`
    },
    {
        problem: "raw_faa_runway_closures: rows with an unknown impact",
        query: `--sql
            SELECT count(*) FROM raw_faa_runway_closures
            WHERE impact IS NULL OR impact NOT IN ('Y', 'R')`
    },
    {
        problem:
            "raw_bts_traffic: rows whose year differs from the year of their file",
        query: "SELECT count(*) FROM raw_bts_traffic WHERE YEAR IS DISTINCT FROM FILE_YEAR"
    },
    {
        problem: "raw_bts_traffic: rows without a month between 1 and 12",
        query: "SELECT count(*) FROM raw_bts_traffic WHERE MONTH IS NULL OR MONTH NOT BETWEEN 1 AND 12"
    },
    {
        problem: "raw_bts_traffic: rows without an origin or destination code",
        query: `--sql
            SELECT count(*) FROM raw_bts_traffic
            WHERE ORIGIN IS NULL OR ORIGIN = '' OR DEST IS NULL OR DEST = ''`
    },
    {
        problem: "raw_bts_traffic: rows with a missing or negative number",
        query: `--sql
            SELECT count(*) FROM raw_bts_traffic
            WHERE DEPARTURES_PERFORMED IS NULL OR DEPARTURES_PERFORMED < 0
               OR SEATS IS NULL OR SEATS < 0
               OR PASSENGERS IS NULL OR PASSENGERS < 0
               OR DISTANCE IS NULL OR DISTANCE < 0`
    },
    {
        problem: "raw_bts_on_time: flights whose date is not in the month of their file",
        query: `--sql
            SELECT count(*) FROM raw_bts_on_time
            WHERE STRFTIME(TRY_STRPTIME(FL_DATE, '%m/%d/%Y %I:%M:%S %p'), '%Y-%m')
                  IS DISTINCT FROM FILE_MONTH`
    },
    {
        problem: "raw_bts_on_time: flights without an origin or destination code",
        query: `--sql
            SELECT count(*) FROM raw_bts_on_time
            WHERE ORIGIN IS NULL OR ORIGIN = '' OR DEST IS NULL OR DEST = ''`
    },
    {
        problem: "raw_bts_on_time: flights without a scheduled departure time",
        query: "SELECT count(*) FROM raw_bts_on_time WHERE CRS_DEP_TIME IS NULL OR CRS_DEP_TIME = ''"
    },
    {
        problem: "raw_bts_on_time: flights that BTS marks as duplicates",
        query: "SELECT count(*) FROM raw_bts_on_time WHERE DUP IS DISTINCT FROM 'N'"
    },
    {
        problem: "raw_dot_fares: rows without a quarter between 1 and 4",
        query: "SELECT count(*) FROM raw_dot_fares WHERE quarter IS NULL OR quarter NOT BETWEEN 1 AND 4"
    },
    {
        problem: "raw_dot_fares: rows without an airport code",
        query: `--sql
            SELECT count(*) FROM raw_dot_fares
            WHERE airport_1 IS NULL OR airport_1 = '' OR airport_2 IS NULL OR airport_2 = ''`
    },
    {
        problem: "raw_dot_fares: rows without a positive fare, passenger count and distance",
        query: `--sql
            SELECT count(*) FROM raw_dot_fares
            WHERE fare IS NULL OR fare <= 0
               OR passengers IS NULL OR passengers <= 0
               OR nsmiles IS NULL OR nsmiles <= 0`
    },
    {
        problem: "raw_dot_fares: airport pairs that appear more than once in a quarter, in either order",
        query: `--sql
            SELECT count(*) FROM (
                SELECT year, quarter
                FROM raw_dot_fares
                GROUP BY year, quarter, LEAST(airport_1, airport_2), GREATEST(airport_1, airport_2)
                HAVING count(*) > 1
            )`
    }
];

/** Checks the raw tables and throws one error that lists all the problems found. */
export async function validateRawData(
    connection: DuckDBConnection
): Promise<void> {
    const problems: string[] = [];

    for (const tableName of ["raw_faa_airports", "raw_bts_airports", "raw_faa_runway_closures"]) {
        const tableQuery = `SELECT count(*) FROM ${tableName}`;
        const rowCount = await readCount(connection, tableQuery);
        if (rowCount === 0) {
            problems.push(`${tableName}: the table is empty`);
        }
    }

    for (const year of businessConfig.trafficYears) {
        const yearQuery = `SELECT count(*) FROM raw_bts_traffic WHERE FILE_YEAR = ${year}`;
        const rowCount = await readCount(connection, yearQuery);
        if (rowCount === 0) {
            problems.push(`raw_bts_traffic: no rows for ${year}`);
        }

        const fareQuery = `SELECT count(*) FROM raw_dot_fares WHERE year = ${year}`;
        const fareCount = await readCount(connection, fareQuery);
        if (fareCount === 0) {
            problems.push(`raw_dot_fares: no fares for ${year}`);
        }
    }

    // The saturation score needs scheduled passenger flights (class F) in every month.
    for (const yearMonth of businessConfig.saturation.months) {
        const monthQuery = `--sql
            SELECT count(*) FROM raw_bts_traffic
            WHERE CLASS = 'F' AND printf('%d-%02d', YEAR, MONTH) = '${yearMonth}'`;
        const rowCount = await readCount(connection, monthQuery);
        if (rowCount === 0) {
            problems.push(`raw_bts_traffic: no scheduled passenger flights for ${yearMonth}`);
        }
    }

    for (const yearMonth of businessConfig.onTimeMonths) {
        const monthQuery = `SELECT count(*) FROM raw_bts_on_time WHERE FILE_MONTH = '${yearMonth}'`;
        const rowCount = await readCount(connection, monthQuery);
        if (rowCount === 0) {
            problems.push(`raw_bts_on_time: no flights for ${yearMonth}`);
        }
    }

    for (const check of checks) {
        const badCount = await readCount(connection, check.query);
        if (badCount > 0) {
            problems.push(`${check.problem}: ${badCount}`);
        }
    }

    if (problems.length > 0) {
        throw new Error(`The raw data is not valid:\n${problems.join("\n")}`);
    }
}

/** Runs a query that returns a single count. */
async function readCount(
    connection: DuckDBConnection,
    query: string
): Promise<number> {
    const result = await connection.runAndReadAll(query);
    const count = result.getRows()[0]?.[0];
    return Number(count);
}
