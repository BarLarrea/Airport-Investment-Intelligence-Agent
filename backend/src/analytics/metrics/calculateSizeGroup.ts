import { businessConfig } from "../../config/businessConfig.js";

export type SizeGroup = "large" | "medium" | "small" | "very small";

/**
 * Returns the size group of an airport, by its share of all the departing passengers
 * in the country, in percent. For example, an airport with 2.2% is large.
 */
export function calculateSizeGroup(shareOfPassengers: number): SizeGroup {
    const { largeFrom, mediumFrom, smallFrom } = businessConfig.airportSizeGroups;

    if (shareOfPassengers >= largeFrom) {
        return "large";
    }
    if (shareOfPassengers >= mediumFrom) {
        return "medium";
    }
    if (shareOfPassengers >= smallFrom) {
        return "small";
    }
    return "very small";
}
