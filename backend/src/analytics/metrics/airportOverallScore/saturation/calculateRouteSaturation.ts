// Calculates how full the flights of every route are, from `bts_route_traffic`:
// 1. Sums the seats and passengers of all the carriers, for each route and month.
// 2. Calculates the occupancy of each month, and its intensity: 0 up to 80% occupancy,
//    then rising faster and faster up to 100.
// 3. Calculates three parts for the year: occupancy, intensity, and persistence
//    (the share of the 12 months with at least 85% occupancy).

import { businessConfig } from "../../../../config/businessConfig.js";
import {
    findRouteSaturation,
    type RouteSaturation
} from "../../../../database/metrics/airportOverallScore/readCleanData/readCleanDataRepository.js";

/** Returns all the routes with scheduled passenger flights, in the order of their codes. */
export async function calculateRouteSaturation(): Promise<RouteSaturation[]> {
    const { months, intensityStartsAt, intensityExponent, saturatedMonthFrom } =
        businessConfig.saturation;
    const { nearlyFullFrom } = businessConfig.unmetDemand;

    return findRouteSaturation(months, {
        intensityStartsAt,
        intensityExponent,
        saturatedMonthFrom,
        nearlyFullFrom
    });
}
