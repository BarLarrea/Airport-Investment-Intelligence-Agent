// The results that come with an answer: the exact numbers, as the backend calculated them.
// Only the fields that the page shows are listed here. The backend sends more.

/** The months are written as 2025-10. */
export interface Period {
    from: string;
    to: string;
}

export interface Airport {
    faaCode: string;
    name: string;
    city: string;
    /** Two letters, such as CA. */
    state: string;
}

/** How large the airport is, and its place among the ranked airports of a similar size. */
export interface AirportSize {
    group: string;
    rankInGroup: number | null;
    airportsInGroup: number;
}

/** Scores are from 0 to 100, or null when the data is missing. */
export interface ExpansionCandidate extends Airport {
    score: number | null;
    scoreParts: {
        saturation: number | null;
        operationalPressure: number | null;
        passengerGrowth: number | null;
    };
    /** Why the airport has no score. Empty when it has one. */
    missingData: string[];
    passengers: number;
    /** The place in the whole country. */
    nationalRank: number | null;
    size: AirportSize;
}

/** The smallest percent of all the US departing passengers in each group. Under the last one is "very small". */
export interface SizeGroupLimits {
    largeFrom: number;
    mediumFrom: number;
    smallFrom: number;
}

export interface ExpansionCandidates {
    period: Period;
    sizeGroupLimits: SizeGroupLimits;
    candidates: ExpansionCandidate[];
    /** All the ranked airports in the searched places, also the ones that are not in the list. */
    rankedAirportCount: number;
    unrankedAirports: ExpansionCandidate[];
}

/** A small airport is not ranked, so it has no overall score, rank, percentiles or size. */
export interface AirportDetails extends Airport {
    score?: number | null;
    nationalRank?: number | null;
    /** The percent of the ranked US airports with a lower score. */
    percentiles?: {
        overall: number | null;
        saturation: number | null;
        operationalPressure: number | null;
        passengerGrowth: number | null;
    };
    size?: AirportSize;
    operationalPressure: {
        score: number | null;
        excessTaxi: { averageExcessMinutes: number | null };
        nasDelay: { minutesPerArrival: number | null };
        /** The busiest hours against the other hours of the day. */
        peakHoursComparison: { extraMinutesInPeakHours: number | null };
    } | null;
    passengerGrowth: {
        score: number | null;
        passengers: { growthPercent: number | null };
    } | null;
    saturation: {
        score: number;
        /** Percent of the seats that were occupied. */
        occupancy: number;
        passengers: number;
    };
}

export interface AirportDetailsResult {
    period: Period;
    airports: AirportDetails[];
    codesWithoutData: string[];
}

export interface FlightShare {
    flights: number;
    percent: number | null;
}

export interface DistanceShares {
    totalFlights: number;
    short: FlightShare;
    medium: FlightShare;
    long: FlightShare;
}

export interface AirportFlightDistances extends Airport {
    allFlights: DistanceShares;
    scheduledPassengerFlights: DistanceShares;
    cargoFlights: DistanceShares;
}

export interface FlightDistancesResult {
    period: Period;
    limits: { shortUpToMiles: number; mediumUpToMiles: number };
    airports: AirportFlightDistances[];
    codesWithoutData: string[];
}

/** Compared with the average of the whole country. */
export type SignLevel = "above" | "notAbove" | "unknown";

/** The dates are written as 2026-03-30. */
export interface RunwayClosure {
    faaCode: string;
    runways: string;
    startDate: string;
    endDate: string;
    sourceUrl: string;
}

export interface UnmetDemandAirport {
    faaCode: string;
    name: string;
    percentiles: {
        cancelledByAirSystem: number | null;
        operationalPressure: number | null;
        nearlyFullFlights: number | null;
    } | null;
    cancellations: { cancelledByAirSystemPercent: number } | null;
    operationalPressure: {
        score: number | null;
        nasDelayMinutesPerArrival: number | null;
    } | null;
    nearlyFullFlights: { nearlyFullPercent: number } | null;
    runwayClosures: RunwayClosure[];
    /** Null when the airport has no closure in our list. */
    nasDelayOnClosureDays: {
        minutesOnClosureDays: number | null;
        minutesOnOtherDays: number | null;
    } | null;
    conclusions: {
        cancellations: SignLevel;
        airTrafficDelays: SignLevel;
        nearlyFullFlights: SignLevel;
    };
}

export interface UnmetDemandResult {
    period: Period;
    airports: UnmetDemandAirport[];
    nationalAverages: {
        cancelledByAirSystemPercent: number | null;
        nasDelayMinutesPerArrival: number | null;
        nearlyFullPercent: number | null;
    };
    codesWithoutData: string[];
}

/** The name says which kind of result it is. */
export type UsedTool =
    | { name: "findExpansionCandidates"; result: ExpansionCandidates }
    | { name: "findAirportDetails"; result: AirportDetailsResult }
    | { name: "findFlightDistances"; result: FlightDistancesResult }
    | { name: "findUnmetDemand"; result: UnmetDemandResult };
