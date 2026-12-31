// The ranking of the airports that need expansion, with the three scores behind each place.

import type { ExpansionCandidates } from "../../api/usedTools";
import { Table } from "../shared/Table";
import { AirportLabel } from "./AirportLabel";
import { formatPercent, formatPlace } from "./formatValues";
import { NumberCell } from "./NumberCell";
import styles from "./numbers.module.css";

interface ExpansionTableProps {
    result: ExpansionCandidates;
}

export function ExpansionTable({ result }: ExpansionTableProps) {
    const { sizeGroupLimits, rankedAirportCount } = result;
    const shownCount = result.candidates.length;
    const largeFrom = formatPercent(sizeGroupLimits.largeFrom);
    const mediumFrom = formatPercent(sizeGroupLimits.mediumFrom);
    const smallFrom = formatPercent(sizeGroupLimits.smallFrom);

    return (
        <>
            <div className={styles.manyColumns}>
                <Table>
                    <thead>
                        <tr>
                            <th>Airport</th>
                            <th>Size</th>
                            <th className={styles.number}>Rank in size group</th>
                            <th className={styles.number}>Rank in the US</th>
                            <th className={styles.number}>Overall score</th>
                            <th className={styles.number}>Saturation score</th>
                            <th className={styles.number}>Operational pressure score</th>
                            <th className={styles.number}>Passenger growth score</th>
                            <th className={styles.number}>Departing passengers</th>
                        </tr>
                    </thead>
                    <tbody>
                        {result.candidates.map((airport) => (
                            <tr key={airport.faaCode}>
                                <th scope="row">
                                    <AirportLabel
                                        faaCode={airport.faaCode}
                                        description={formatPlace(airport.city, airport.state)}
                                    />
                                </th>
                                <td className={styles.sizeGroup}>{airport.size.group}</td>
                                <NumberCell
                                    value={airport.size.rankInGroup}
                                    format={(rank) => `${rank} of ${airport.size.airportsInGroup}`}
                                />
                                <NumberCell value={airport.nationalRank} />
                                <NumberCell value={airport.score} isStrong />
                                <NumberCell value={airport.scoreParts.saturation} />
                                <NumberCell value={airport.scoreParts.operationalPressure} />
                                <NumberCell value={airport.scoreParts.passengerGrowth} />
                                <NumberCell value={airport.passengers} />
                            </tr>
                        ))}
                    </tbody>
                </Table>
            </div>

            {rankedAirportCount > shownCount && (
                <p className={styles.note}>
                    Showing the {shownCount} highest of {rankedAirportCount} ranked airports in the searched
                    places. You can ask for more.
                </p>
            )}
            <p className={styles.note}>
                Scores are from 0 to 100. A higher overall score means a stronger need for expansion. The
                three scores behind it are only signs of that need. Both ranks are the place by overall score
                among the ranked airports in the whole US, not only the ones in this table.
            </p>
            <p className={styles.note}>
                Size is the airport's share of all departing passengers in the US: large is {largeFrom} or
                more, medium is {mediumFrom} to {largeFrom}, small is {smallFrom} to {mediumFrom}, and very
                small is less than {smallFrom}. The limits are those of the FAA, and the shares are
                calculated from our traffic data.
            </p>
            {result.unrankedAirports.map((airport) => (
                <p key={airport.faaCode} className={styles.note}>
                    {airport.faaCode} is not ranked. {airport.missingData.join(". ")}.
                </p>
            ))}
        </>
    );
}
