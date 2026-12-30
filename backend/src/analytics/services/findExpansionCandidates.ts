// Prepares the list of candidates for expansion, in the whole country or in some states.
// It takes the airports in the order of their overall score, adds the name, city and
// state of each one, and keeps only the airports that were asked for.
// The scores themselves are read from the saved metrics, which `npm run metrics` calculates.

import { businessConfig } from "../../config/businessConfig.js";
import type { AirportOverallScore } from "../metrics/airportOverallScore/calculateOverallScore.js";
import type { Period } from "../metrics/period.js";
import { calculatePercentile } from "../metrics/calculatePercentile.js";
import {
    calculateSizeGroup,
    type SizeGroup
} from "../metrics/calculateSizeGroup.js";
import {
    findAirports,
    type Airport
} from "../../database/airportRepository.js";
import { readAirportOverallScores } from "../../database/metrics/airportOverallScore/readMetricTables/readAirportOverallScores.js";
import { roundNumbers } from "./roundNumbers.js";

export interface CandidateSearch {
    /** Two-letter codes, such as ["MA", "CT"]. Without it, the whole country. */
    states?: string[] | undefined;
    /** The largest number of candidates to return. */
    limit?: number | undefined;
}

/** How each score compares with the ranked airports. Null when the score is missing. */
export interface ScorePercentiles {
    overall: number | null;
    saturation: number | null;
    operationalPressure: number | null;
    passengerGrowth: number | null;
}

/** How large the airport is, and its place among the ranked airports of a similar size. */
export interface AirportSize {
    group: SizeGroup;
    /** Percent of all the departing passengers in the country. */
    shareOfPassengers: number;
    /** The place by overall score inside the group. Null when the airport has no score. */
    rankInGroup: number | null;
    /** Number of ranked airports in the group, in the whole country. */
    airportsInGroup: number;
}

/** One airport: its details, its scores, and how it compares with the other airports. */
export interface ExpansionCandidate extends Airport, AirportOverallScore {
    /** The percent of the ranked airports in the whole country with a lower score. */
    percentiles: ScorePercentiles;
    /** The place in the whole country, also when only some states were asked for. */
    nationalRank: number | null;
    size: AirportSize;
}

/** The smallest share of all the departing passengers, in percent, in each group. Under the last one is "very small". */
export interface SizeGroupLimits {
    largeFrom: number;
    mediumFrom: number;
    smallFrom: number;
}

export interface ExpansionCandidates {
    period: Period;
    /** Returned with the airports, so the explanation of the groups always matches the calculation. */
    sizeGroupLimits: SizeGroupLimits;
    /** From the highest score to the lowest, up to the limit. */
    candidates: ExpansionCandidate[];
    /** All the ranked airports in the requested states, also the ones after the limit. */
    rankedAirportCount: number;
    /** Airports without a score, so the answer can say that they were not ranked. */
    unrankedAirports: ExpansionCandidate[];
}

export async function findExpansionCandidates(
    search: CandidateSearch = {}
): Promise<ExpansionCandidates> {
    const { minPassengers, defaultLimit } = businessConfig.expansionCandidates;
    const { states, limit = defaultLimit } = search;

    const savedScores = await readAirportOverallScores();
    // All the rows have the same period, so the result holds it once and not in every airport.
    const period = savedScores[0]!.period;
    const scores = savedScores.map(({ period, ...airport }) => airport);

    const airports = await findAirports();
    const airportsByCode = new Map(
        airports.map((airport) => [airport.faaCode, airport])
    );

    const largeScores = scores.filter(
        (airport) => airport.passengers >= minPassengers
    );
    const rankedScores = largeScores.filter(
        (airport) => airport.score !== null
    );

    // All the airports with traffic, also the ones that are too small for the list.
    let totalPassengers = 0;
    for (const airport of scores) {
        totalPassengers += airport.passengers;
    }

    // The scores are already ordered, so the place in the list is the rank.
    const largeAirports = largeScores.map((airport, index) => ({
        // The codes in the traffic data come from the FAA list, so every code is found.
        ...airportsByCode.get(airport.faaCode)!,
        ...airport,
        percentiles: compareWithRanked(airport, rankedScores),
        nationalRank: airport.score === null ? null : index + 1,
        size: describeSize(airport, rankedScores, totalPassengers)
    }));

    const requestedAirports = largeAirports.filter(
        (airport) => states === undefined || states.includes(airport.state)
    );
    const candidates = requestedAirports.filter(
        (airport) => airport.score !== null
    );
    const unrankedAirports = requestedAirports.filter(
        (airport) => airport.score === null
    );

    return roundNumbers({
        period,
        sizeGroupLimits: businessConfig.airportSizeGroups,
        candidates: candidates.slice(0, limit),
        rankedAirportCount: candidates.length,
        unrankedAirports
    });
}

/** Compares each score of one airport with the same score of all the ranked airports. */
function compareWithRanked(
    airport: AirportOverallScore,
    rankedScores: AirportOverallScore[]
): ScorePercentiles {
    const overallScores = rankedScores.map((ranked) => ranked.score);
    const saturationScores = rankedScores.map(
        (ranked) => ranked.scoreParts.saturation
    );
    const pressureScores = rankedScores.map(
        (ranked) => ranked.scoreParts.operationalPressure
    );
    const growthScores = rankedScores.map(
        (ranked) => ranked.scoreParts.passengerGrowth
    );

    const { saturation, operationalPressure, passengerGrowth } =
        airport.scoreParts;
    return {
        overall: calculatePercentile(airport.score, overallScores),
        saturation: calculatePercentile(saturation, saturationScores),
        operationalPressure: calculatePercentile(
            operationalPressure,
            pressureScores
        ),
        passengerGrowth: calculatePercentile(passengerGrowth, growthScores)
    };
}

/** Finds the size group of one airport, and its place among the ranked airports in the group. */
function describeSize(
    airport: AirportOverallScore,
    rankedScores: AirportOverallScore[],
    totalPassengers: number
): AirportSize {
    const share = (100 * airport.passengers) / totalPassengers;
    const group = calculateSizeGroup(share);

    // The ranked airports are ordered by score, so counting them gives the place in the group.
    let airportsInGroup = 0;
    let rankInGroup: number | null = null;
    for (const ranked of rankedScores) {
        const rankedShare = (100 * ranked.passengers) / totalPassengers;
        if (calculateSizeGroup(rankedShare) !== group) {
            continue;
        }
        airportsInGroup += 1;
        if (ranked.faaCode === airport.faaCode) {
            rankInGroup = airportsInGroup;
        }
    }

    return { group, shareOfPassengers: share, rankInGroup, airportsInGroup };
}
