import assert from "node:assert/strict";
import { beforeEach, describe, test } from "node:test";
import { DuckDBInstance, type DuckDBConnection } from "@duckdb/node-api";
import { createBtsFlights } from "../../../src/etl/transform/createBtsFlights.js";

describe("createBtsFlights", () => {
    let connection: DuckDBConnection;

    // Every test starts with a small code dictionary and two flights: one that left
    // before midnight and arrived late, and one that was cancelled.
    beforeEach(async () => {
        const database = await DuckDBInstance.create(":memory:");
        connection = await database.connect();

        await connection.run(`--sql
            CREATE TABLE airport_codes AS
            SELECT * FROM (VALUES ('SFO', 'SFO'), ('AZA', 'IWA')) AS t(bts_code, faa_code)
        `);
        await connection.run(`--sql
            CREATE TABLE raw_bts_on_time (
                FL_DATE VARCHAR, OP_UNIQUE_CARRIER VARCHAR, ORIGIN VARCHAR, DEST VARCHAR,
                CRS_DEP_TIME VARCHAR, DEP_TIME VARCHAR, DEP_DELAY DOUBLE, TAXI_OUT DOUBLE,
                CRS_ARR_TIME VARCHAR, ARR_TIME VARCHAR, ARR_DELAY DOUBLE, TAXI_IN DOUBLE,
                CANCELLED DOUBLE, CANCELLATION_CODE VARCHAR, DIVERTED DOUBLE,
                CARRIER_DELAY DOUBLE, WEATHER_DELAY DOUBLE, NAS_DELAY DOUBLE,
                SECURITY_DELAY DOUBLE, LATE_AIRCRAFT_DELAY DOUBLE
            )
        `);
        await connection.run(`--sql
            INSERT INTO raw_bts_on_time VALUES
                ('8/1/2026 12:00:00 AM', 'G4', 'AZA', 'SFO', '2330', '2400', 30, 25,
                 '0125', '0150', 25, 6, 0, NULL, 0, 5, 0, 20, 0, 0),
                ('8/2/2026 12:00:00 AM', 'G4', 'SFO', 'AZA', '0830', NULL, NULL, NULL,
                 '1030', NULL, NULL, NULL, 1, 'B', 0, NULL, NULL, NULL, NULL, NULL)
        `);
    });

    test("converts a flight, including its FAA codes and a departure at midnight", async () => {
        await createBtsFlights(connection);

        const result = await connection.runAndReadAll(
            "SELECT * FROM bts_flights WHERE NOT is_cancelled"
        );
        assert.deepEqual(result.getRowObjectsJson(), [
            {
                flight_date: "2026-08-01",
                carrier_code: "G4",
                origin_bts_code: "AZA",
                origin_faa_code: "IWA",
                dest_bts_code: "SFO",
                dest_faa_code: "SFO",
                scheduled_departure_time: "23:30:00",
                actual_departure_time: "00:00:00",
                departure_delay_minutes: 30,
                taxi_out_minutes: 25,
                scheduled_arrival_time: "01:25:00",
                actual_arrival_time: "01:50:00",
                arrival_delay_minutes: 25,
                taxi_in_minutes: 6,
                is_cancelled: false,
                cancellation_reason: null,
                is_diverted: false,
                carrier_delay_minutes: 5,
                weather_delay_minutes: 0,
                air_system_delay_minutes: 20,
                security_delay_minutes: 0,
                late_aircraft_delay_minutes: 0
            }
        ]);
    });

    test("keeps a cancelled flight, with empty values for what did not happen", async () => {
        await createBtsFlights(connection);

        const result = await connection.runAndReadAll(`--sql
            SELECT scheduled_departure_time, actual_departure_time, departure_delay_minutes,
                   taxi_out_minutes, cancellation_reason
            FROM bts_flights
            WHERE is_cancelled
        `);
        assert.deepEqual(result.getRowObjectsJson(), [
            {
                scheduled_departure_time: "08:30:00",
                actual_departure_time: null,
                departure_delay_minutes: null,
                taxi_out_minutes: null,
                cancellation_reason: "weather"
            }
        ]);
    });
});
