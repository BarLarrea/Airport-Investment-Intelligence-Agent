// A table cell with one number, and a short detail under it.
// A missing number is shown as "No data", so it does not look like a zero.

import { formatNumber } from "./formatValues";
import styles from "./numbers.module.css";

interface NumberCellProps {
    value: number | null | undefined;
    /** Writes the number as text. Without it, a plain number. */
    format?: (value: number) => string;
    detail?: string | undefined;
    /** Makes the number stand out. */
    isStrong?: boolean;
}

export function NumberCell({
    value,
    format = formatNumber,
    detail,
    isStrong = false
}: NumberCellProps) {
    if (value === null || value === undefined) {
        return (
            <td className={styles.number}>
                <span className={styles.missing}>No data</span>
            </td>
        );
    }

    return (
        <td className={styles.number}>
            <span className={isStrong ? styles.strong : undefined}>{format(value)}</span>
            {detail !== undefined && <span className={styles.detail}>{detail}</span>}
        </td>
    );
}
