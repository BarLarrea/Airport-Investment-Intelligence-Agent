// The numbers behind an answer, straight from the calculations of the backend.
// The model does not write them, so they are always exact.

import type { UsedTool } from "../../api/usedTools";
import { AirportDetailsTable } from "./AirportDetailsTable";
import { ExpansionTable } from "./ExpansionTable";
import { FlightDistancesTable } from "./FlightDistancesTable";
import { formatMonth } from "./formatValues";
import styles from "./numbers.module.css";
import { UnmetDemandTable } from "./UnmetDemandTable";

interface ExactNumbersProps {
    usedTools: UsedTool[];
}

export function ExactNumbers({ usedTools }: ExactNumbersProps) {
    return (
        <>
            {usedTools.map((tool, index) => {
                const { from, to } = tool.result.period;
                // The ranking has no such list, because the user does not name its airports.
                const codesWithoutData =
                    "codesWithoutData" in tool.result ? tool.result.codesWithoutData : [];
                return (
                    <section key={index} className={styles.panel} aria-label="Exact numbers">
                        <header className={styles.header}>
                            <h2>Exact numbers</h2>
                            <span>
                                {formatMonth(from)} to {formatMonth(to)}
                            </span>
                        </header>
                        <ResultTable tool={tool} />
                        {codesWithoutData.length > 0 && (
                            <p className={styles.note}>
                                No data for {codesWithoutData.join(", ")}.
                            </p>
                        )}
                        <p className={styles.note}>
                            Calculated from public FAA and BTS data, not written by the AI model.
                        </p>
                    </section>
                );
            })}
        </>
    );
}

interface ResultTableProps {
    tool: UsedTool;
}

/** Each kind of result has its own table. */
function ResultTable({ tool }: ResultTableProps) {
    switch (tool.name) {
        case "findExpansionCandidates":
            return <ExpansionTable result={tool.result} />;
        case "findAirportDetails":
            return <AirportDetailsTable result={tool.result} />;
        case "findFlightDistances":
            return <FlightDistancesTable result={tool.result} />;
        case "findUnmetDemand":
            return <UnmetDemandTable result={tool.result} />;
    }
}
