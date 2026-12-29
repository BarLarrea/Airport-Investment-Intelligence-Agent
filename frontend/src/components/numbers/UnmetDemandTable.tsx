// The signs of unmet demand at each airport, next to the average of the whole country.
// A number above the average stands out. The backend decides which ones are above it.

import type { UnmetDemandResult } from "../../api/usedTools";
import { Table } from "../shared/Table";
import { AirportLabel } from "./AirportLabel";
import { describePercentile } from "./describePercentile";
import { capitalizeWords, formatDate, formatPercent } from "./formatValues";
import { NumberCell } from "./NumberCell";
import styles from "./numbers.module.css";

interface UnmetDemandTableProps {
    result: UnmetDemandResult;
}

export function UnmetDemandTable({ result }: UnmetDemandTableProps) {
    const { airports, nationalAverages } = result;
    const hasClosureDays = airports.some((airport) => airport.nasDelayOnClosureDays !== null);
    const closures = airports.flatMap((airport) => airport.runwayClosures);

    return (
        <>
            <Table>
                <thead>
                    <tr>
                        <th>Sign</th>
                        {airports.map((airport) => (
                            <th key={airport.faaCode} className={styles.number}>
                                <AirportLabel
                                    faaCode={airport.faaCode}
                                    description={capitalizeWords(airport.name)}
                                />
                            </th>
                        ))}
                        <th className={styles.number}>US average</th>
                    </tr>
                </thead>
                <tbody>
                    <tr>
                        <th scope="row">
                            Cancelled arrivals
                            <span className={styles.detail}>because of the aviation system</span>
                        </th>
                        {airports.map((airport) => (
                            <NumberCell
                                key={airport.faaCode}
                                value={airport.cancellations?.cancelledByAirSystemPercent}
                                format={formatPercent}
                                detail={describePercentile(airport.percentiles?.cancelledByAirSystem)}
                                isStrong={airport.conclusions.cancellations === "above"}
                            />
                        ))}
                        <NumberCell
                            value={nationalAverages.cancelledByAirSystemPercent}
                            format={formatPercent}
                        />
                    </tr>
                    <tr>
                        <th scope="row">
                            Air traffic delay
                            <span className={styles.detail}>minutes per arrival</span>
                        </th>
                        {airports.map((airport) => (
                            <NumberCell
                                key={airport.faaCode}
                                value={airport.operationalPressure?.nasDelayMinutesPerArrival}
                                isStrong={airport.conclusions.airTrafficDelays === "above"}
                            />
                        ))}
                        <NumberCell value={nationalAverages.nasDelayMinutesPerArrival} />
                    </tr>
                    {hasClosureDays && (
                        <>
                            <tr>
                                <th scope="row" className={styles.part}>
                                    On runway closure days
                                </th>
                                {airports.map((airport) => (
                                    <NumberCell
                                        key={airport.faaCode}
                                        value={airport.nasDelayOnClosureDays?.minutesOnClosureDays}
                                    />
                                ))}
                                <td />
                            </tr>
                            <tr>
                                <th scope="row" className={styles.part}>
                                    On the other days
                                </th>
                                {airports.map((airport) => (
                                    <NumberCell
                                        key={airport.faaCode}
                                        value={airport.nasDelayOnClosureDays?.minutesOnOtherDays}
                                    />
                                ))}
                                <td />
                            </tr>
                        </>
                    )}
                    <tr>
                        <th scope="row">
                            Operational pressure
                            <span className={styles.detail}>score from 0 to 100</span>
                        </th>
                        {airports.map((airport) => (
                            <NumberCell
                                key={airport.faaCode}
                                value={airport.operationalPressure?.score}
                                detail={describePercentile(airport.percentiles?.operationalPressure)}
                            />
                        ))}
                        <td />
                    </tr>
                    <tr>
                        <th scope="row">
                            Nearly full flights
                            <span className={styles.detail}>percent of departing flights</span>
                        </th>
                        {airports.map((airport) => (
                            <NumberCell
                                key={airport.faaCode}
                                value={airport.nearlyFullFlights?.nearlyFullPercent}
                                format={formatPercent}
                                detail={describePercentile(airport.percentiles?.nearlyFullFlights)}
                                isStrong={airport.conclusions.nearlyFullFlights === "above"}
                            />
                        ))}
                        <NumberCell
                            value={nationalAverages.nearlyFullPercent}
                            format={formatPercent}
                        />
                    </tr>
                </tbody>
            </Table>

            <p className={styles.note}>Bold numbers are above the US average.</p>
            {closures.map((closure) => (
                <p key={closure.faaCode + closure.startDate + closure.runways} className={styles.note}>
                    {closure.faaCode} runway closure: {closure.runways},{" "}
                    {formatDate(closure.startDate)} to {formatDate(closure.endDate)}.{" "}
                    <a href={closure.sourceUrl} target="_blank" rel="noreferrer">
                        FAA report
                    </a>
                </p>
            ))}
        </>
    );
}
