// The flights out of each airport, divided by distance: one table for each airport.

import type { FlightDistancesResult } from "../../api/usedTools";
import { Table } from "../shared/Table";
import { AirportLabel } from "./AirportLabel";
import { formatNumber, formatPercent, formatPlace } from "./formatValues";
import { NumberCell } from "./NumberCell";
import styles from "./numbers.module.css";

interface FlightDistancesTableProps {
    result: FlightDistancesResult;
}

export function FlightDistancesTable({ result }: FlightDistancesTableProps) {
    const shortUpTo = formatNumber(result.limits.shortUpToMiles);
    const mediumUpTo = formatNumber(result.limits.mediumUpToMiles);

    return (
        <>
            {result.airports.map((airport) => {
                const rows = [
                    { label: "All flights", shares: airport.allFlights },
                    { label: "Scheduled passenger", shares: airport.scheduledPassengerFlights },
                    { label: "Cargo", shares: airport.cargoFlights }
                ];
                return (
                    <Table key={airport.faaCode}>
                        <thead>
                            <tr>
                                <th>
                                    <AirportLabel
                                        faaCode={airport.faaCode}
                                        description={formatPlace(airport.city, airport.state)}
                                    />
                                </th>
                                <th className={styles.number}>
                                    Short
                                    <span className={styles.detail}>up to {shortUpTo} mi</span>
                                </th>
                                <th className={styles.number}>
                                    Medium
                                    <span className={styles.detail}>up to {mediumUpTo} mi</span>
                                </th>
                                <th className={styles.number}>
                                    Long
                                    <span className={styles.detail}>above {mediumUpTo} mi</span>
                                </th>
                                <th className={styles.number}>Departing flights</th>
                            </tr>
                        </thead>
                        <tbody>
                            {rows.map(({ label, shares }) => (
                                <tr key={label}>
                                    <th scope="row">{label}</th>
                                    {[shares.short, shares.medium, shares.long].map(
                                        (share, index) => (
                                            <NumberCell
                                                key={index}
                                                value={share.percent}
                                                format={formatPercent}
                                                detail={`${formatNumber(share.flights)} flights`}
                                            />
                                        )
                                    )}
                                    <NumberCell value={shares.totalFlights} />
                                </tr>
                            ))}
                        </tbody>
                    </Table>
                );
            })}
        </>
    );
}
