// The ranking of the airports that need expansion, with the three scores behind each place.

import type { ExpansionCandidates } from "../../api/usedTools";
import { Table } from "../shared/Table";
import { AirportLabel } from "./AirportLabel";
import { describeRankInGroup } from "./describeRankInGroup";
import { formatPlace } from "./formatValues";
import { NumberCell } from "./NumberCell";
import styles from "./numbers.module.css";

interface ExpansionTableProps {
    result: ExpansionCandidates;
}

export function ExpansionTable({ result }: ExpansionTableProps) {
    return (
        <>
            <Table>
                <thead>
                    <tr>
                        <th>Airport</th>
                        <th className={styles.number}>Rank in the US</th>
                        <th className={styles.number}>Overall score</th>
                        <th className={styles.number}>Saturation</th>
                        <th className={styles.number}>Operational pressure</th>
                        <th className={styles.number}>Passenger growth</th>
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
                            <NumberCell
                                value={airport.nationalRank}
                                detail={describeRankInGroup(airport.size)}
                            />
                            <NumberCell value={airport.score} isStrong />
                            <NumberCell value={airport.scoreParts.saturation} />
                            <NumberCell value={airport.scoreParts.operationalPressure} />
                            <NumberCell value={airport.scoreParts.passengerGrowth} />
                            <NumberCell value={airport.passengers} />
                        </tr>
                    ))}
                </tbody>
            </Table>

            <p className={styles.note}>
                Scores are from 0 to 100. A higher overall score means a stronger need for expansion. The
                three scores behind it are only signs of that need. The rank is the place by overall score
                among all the ranked US airports, not only the ones in this table. Under it is the place
                among the US airports of a similar size.
            </p>
            {result.unrankedAirports.map((airport) => (
                <p key={airport.faaCode} className={styles.note}>
                    {airport.faaCode} is not ranked. {airport.missingData.join(". ")}.
                </p>
            ))}
        </>
    );
}
