/** The first and the last month of a calculation, such as 2025-10 and 2026-09. */
export interface Period {
    from: string;
    to: string;
}

/** The months are in order, from the first to the last. */
export function toPeriod(months: string[]): Period {
    return { from: months[0]!, to: months[months.length - 1]! };
}
