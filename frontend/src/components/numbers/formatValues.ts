// Turns the values of the backend into text. The numbers are already rounded there.

export function formatNumber(value: number): string {
    return value.toLocaleString("en-US");
}

export function formatPercent(value: number): string {
    return `${formatNumber(value)}%`;
}

/** Adds a plus sign, so that growth and decline are easy to tell apart. */
export function formatChange(value: number): string {
    if (value > 0) {
        return `+${formatPercent(value)}`;
    }
    return formatPercent(value);
}

/** "2025-10" becomes "October 2025". */
export function formatMonth(month: string): string {
    const date = new Date(`${month}-01`);
    return date.toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
}

/** "2026-03-30" becomes "March 30, 2026". */
export function formatDate(day: string): string {
    const date = new Date(day);
    return date.toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });
}

/** "SANTA ANA" and "CA" become "Santa Ana, CA". */
export function formatPlace(city: string, state: string): string {
    return `${capitalizeWords(city)}, ${state}`;
}

/** "CHICAGO O'HARE INTL" becomes "Chicago O'Hare Intl". */
export function capitalizeWords(name: string): string {
    const lowerCase = name.toLowerCase();
    return lowerCase.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}
