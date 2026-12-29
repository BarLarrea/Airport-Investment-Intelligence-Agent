import type { DuckDBConnection } from "@duckdb/node-api";

/** Creates the clean tables that the services read, without any rows. Shared by several tests. */
export async function createEmptyTables(connection: DuckDBConnection): Promise<void> {
    await connection.run(`--sql
        CREATE TABLE faa_airports (
            faa_code VARCHAR,
            name VARCHAR,
            city VARCHAR,
            state VARCHAR
        )
    `);
    await connection.run(`--sql
        CREATE TABLE bts_route_traffic (
            year INTEGER,
            month INTEGER,
            origin_bts_code VARCHAR,
            origin_faa_code VARCHAR,
            dest_bts_code VARCHAR,
            dest_faa_code VARCHAR,
            service_class VARCHAR,
            departures INTEGER,
            seats INTEGER,
            passengers INTEGER,
            distance_miles INTEGER
        )
    `);
    await connection.run(`--sql
        CREATE TABLE bts_flights (
            flight_date DATE,
            origin_faa_code VARCHAR,
            dest_faa_code VARCHAR,
            scheduled_departure_time TIME,
            scheduled_arrival_time TIME,
            taxi_out_minutes INTEGER,
            taxi_in_minutes INTEGER,
            arrival_delay_minutes INTEGER,
            air_system_delay_minutes INTEGER,
            is_cancelled BOOLEAN,
            is_diverted BOOLEAN,
            cancellation_reason VARCHAR
        )
    `);
    await connection.run(`--sql
        CREATE TABLE faa_runway_closures (
            faa_code VARCHAR,
            runways VARCHAR,
            start_date DATE,
            end_date DATE,
            expected_impact VARCHAR,
            are_dates_planned BOOLEAN,
            source_url VARCHAR
        )
    `);
}
