// Reads the details of airports from the clean table `faa_airports`.

import { getConnection } from "../../database/connection.js";

export interface Airport {
    faaCode: string;
    name: string;
    city: string;
    /** Two letters, such as CA. */
    state: string;
}

/** Returns all the airports in the FAA list, in the order of their codes. */
export async function findAirports(): Promise<Airport[]> {
    const connection = getConnection();
    const result = await connection.runAndReadAll(`--sql
        SELECT
            faa_code AS "faaCode",
            name,
            city,
            state
        FROM faa_airports
        ORDER BY faa_code
    `);
    const airports = result.getRowObjectsJson();
    return airports as unknown as Airport[];
}
