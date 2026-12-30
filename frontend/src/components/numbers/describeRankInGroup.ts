import type { AirportSize } from "../../api/usedTools";

/** For example, "14 of 30 large airports". */
export function describeRankInGroup(size: AirportSize | undefined): string | undefined {
    if (size === undefined || size.rankInGroup === null) {
        return undefined;
    }
    return `${size.rankInGroup} of ${size.airportsInGroup} ${size.group} airports`;
}
