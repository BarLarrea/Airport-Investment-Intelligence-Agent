// The detailed numbers of the airports in the question, side by side: one column for each airport.

import type { AirportDetailsResult, AirportSize } from "../../api/usedTools";
import { Table } from "../shared/Table";
import { AirportLabel } from "./AirportLabel";
import { describePercentile } from "./describePercentile";
import { formatChange, formatPercent, formatPlace } from "./formatValues";
import { NumberCell } from "./NumberCell";
import styles from "./numbers.module.css";

interface AirportDetailsTableProps {
    result: AirportDetailsResult;
}

export function AirportDetailsTable({ result }: AirportDetailsTableProps) {
    const { airports } = result;

    return (
        <>
            <Table>
                <thead>
                    <tr>
                        <th>Measure</th>
                        {airports.map((airport) => (
                            <th key={airport.faaCode} className={styles.number}>
                                <AirportLabel
                                    faaCode={airport.faaCode}
                                    description={formatPlace(airport.city, airport.state)}
                                />
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <th scope="row">Overall score</th>
                        {airports.map((airport) => (
                            <NumberCell
                                key={airport.faaCode}
                                value={airport.score}
                                detail={describePercentile(airport.percentiles?.overall)}
                                isStrong
                            />
                        ))}
                    </tr>
                    <tr>
                        <th scope="row" className={styles.part}>
                            Rank in the US
                        </th>
                        {airports.map((airport) => (
                            <NumberCell
                                key={airport.faaCode}
                                value={airport.nationalRank}
                                detail={describeRankInGroup(airport.size)}
                            />
                        ))}
                    </tr>
                    <tr>
                        <th scope="row">Operational pressure score</th>
                        {airports.map((airport) => (
                            <NumberCell
                                key={airport.faaCode}
                                value={airport.operationalPressure?.score}
                                detail={describePercentile(airport.percentiles?.operationalPressure)}
                                isStrong
                            />
                        ))}
                    </tr>
                    <tr>
                        <th scope="row" className={styles.part}>
                            Extra taxi minutes per flight
                        </th>
                        {airports.map((airport) => (
                            <NumberCell
                                key={airport.faaCode}
                                value={airport.operationalPressure?.excessTaxi.averageExcessMinutes}
                            />
                        ))}
                    </tr>
                    <tr>
                        <th scope="row" className={styles.part}>
                            Air traffic delay minutes per arrival
                        </th>
                        {airports.map((airport) => (
                            <NumberCell
                                key={airport.faaCode}
                                value={airport.operationalPressure?.nasDelay.minutesPerArrival}
                            />
                        ))}
                    </tr>
                    <tr>
                        <th scope="row" className={styles.part}>
                            Added taxi minutes in the busiest hours
                        </th>
                        {airports.map((airport) => (
                            <NumberCell
                                key={airport.faaCode}
                                value={
                                    airport.operationalPressure?.peakHoursComparison
                                        .extraMinutesInPeakHours
                                }
                            />
                        ))}
                    </tr>
                    <tr>
                        <th scope="row">Saturation score</th>
                        {airports.map((airport) => (
                            <NumberCell
                                key={airport.faaCode}
                                value={airport.saturation.score}
                                detail={describePercentile(airport.percentiles?.saturation)}
                                isStrong
                            />
                        ))}
                    </tr>
                    <tr>
                        <th scope="row" className={styles.part}>
                            Occupied seats
                        </th>
                        {airports.map((airport) => (
                            <NumberCell
                                key={airport.faaCode}
                                value={airport.saturation.occupancy}
                                format={formatPercent}
                            />
                        ))}
                    </tr>
                    <tr>
                        <th scope="row">Passenger growth score</th>
                        {airports.map((airport) => (
                            <NumberCell
                                key={airport.faaCode}
                                value={airport.passengerGrowth?.score}
                                detail={describePercentile(airport.percentiles?.passengerGrowth)}
                                isStrong
                            />
                        ))}
                    </tr>
                    <tr>
                        <th scope="row" className={styles.part}>
                            Change in passengers
                        </th>
                        {airports.map((airport) => (
                            <NumberCell
                                key={airport.faaCode}
                                value={airport.passengerGrowth?.passengers.growthPercent}
                                format={formatChange}
                            />
                        ))}
                    </tr>
                    <tr>
                        <th scope="row">Departing passengers</th>
                        {airports.map((airport) => (
                            <NumberCell
                                key={airport.faaCode}
                                value={airport.saturation.passengers}
                                detail={airport.size && `${airport.size.group} airport`}
                            />
                        ))}
                    </tr>
                </tbody>
            </Table>
            <p className={styles.note}>
                Scores are from 0 to 100, and are compared with all the ranked US airports.
            </p>
        </>
    );
}

/** For example, "14 of 30 large airports". */
function describeRankInGroup(size: AirportSize | undefined): string | undefined {
    if (size === undefined || size.rankInGroup === null) {
        return undefined;
    }
    return `${size.rankInGroup} of ${size.airportsInGroup} ${size.group} airports`;
}
