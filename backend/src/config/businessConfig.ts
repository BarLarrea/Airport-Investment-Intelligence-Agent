/** The latest 12 months with full traffic data. All the metrics use the same months. */
const latestFullYear = [
    "2025-10",
    "2025-11",
    "2025-12",
    "2026-01",
    "2026-02",
    "2026-03",
    "2026-04",
    "2026-05",
    "2026-06",
    "2026-07",
    "2026-08",
    "2026-09"
];

/** The same 12 months, one year earlier. */
const previousFullYear = latestFullYear.map((yearMonth) => {
    const [year, month] = yearMonth.split("-");
    return `${Number(year) - 1}-${month}`;
});

/** Business settings and analysis policy shared by all data sources. */
export const businessConfig = {
    /** Calendar years of traffic data the analysis covers. */
    trafficYears: [2024, 2025, 2026],

    /** Months of single-flight data, for delays and congestion: the latest full year of traffic data. */
    onTimeMonths: latestFullYear,

    /**
     * Largest difference in latitude and in longitude, in degrees, at which a BTS
     * code and an FAA airport are the same airport. 0.02 degrees is up to 1.4 miles.
     */
    airportMatchToleranceDegrees: 0.02,

    /** Saturation score: how much of the seat supply is used. All the parts are from 0 to 100. */
    saturation: {
        months: latestFullYear,

        /** Share of each part in the score. The shares add up to 1. */
        weights: {
            occupancy: 0.7,
            intensity: 0.25,
            persistence: 0.05
        },

        /** Monthly occupancy, in percent, above which the intensity starts to rise from zero. */
        intensityStartsAt: 80,

        /** 2 makes the intensity rise faster as the flights get closer to full. */
        intensityExponent: 2,

        /** Monthly occupancy, in percent, from which a month counts as saturated. */
        saturatedMonthFrom: 85
    },

    /** Operational pressure: minutes that aircraft lose at an airport, and a score from 0 to 100. */
    operationalPressure: {
        months: latestFullYear,

        /** The taxi time when the way is nearly free: the limit of the fastest 10% of the flights. */
        baselinePercentile: 0.1,

        /** Number of busiest hours of the day that are compared with the other hours. */
        peakHourCount: 4,

        /** Arrival delay, in minutes, from which airlines report the causes of the delay to BTS. */
        delayCauseFrom: 15,

        /** Lost minutes that give a part of the score 100 points. BTS counts a flight as late from 15. */
        fullScoreMinutes: 15,

        /** Share of each part in the score. The shares add up to 1. */
        weights: {
            taxiIn: 0.35,
            taxiOut: 0.35,
            nasDelay: 0.3
        }
    },

    /** Passenger growth: the latest full year compared with the year before it. */
    passengerGrowth: {
        months: latestFullYear,
        previousMonths: previousFullYear,

        /** Growth, in percent, that gives a score of 100. The same decline gives 0, and no change gives 50. */
        fullScorePercent: 25
    },

    /** The flights out of an airport, divided by their distance. */
    flightDistance: {
        months: latestFullYear,

        /**
         * A flight up to the first limit is short, up to the second one is medium, and above it
         * is long. The limits are 1,500 km and 4,000 km, the ones that IATA, the International Air
         * Transport Association, uses in its report about the United States (note 3 in the report).
         * There is no single definition for all of aviation, so a question can ask for other ones.
         * Source: https://www.iata.org/en/iata-repository/publications/economic-reports/regional-air-connectivity-in-the-united-states/
         */
        shortUpToMiles: 932.1,
        mediumUpToMiles: 2485.5
    },

    /** Signs of demand for flights that an airport did not meet. */
    unmetDemand: {
        months: latestFullYear,

        /**
         * Monthly occupancy of a route, in percent, from which its flights count as nearly full.
         * This is our own choice: at such an average, some of the flights were probably full.
         */
        nearlyFullFrom: 90,

        /** The largest number of airports in one question. */
        maxAirports: 5
    },

    /** Overall score: the three scores together, for ranking the airports. */
    overallScore: {
        months: latestFullYear,

        /**
         * Share of each score. The shares add up to 1. Saturation has a high share because
         * its scores are close together, so it would hardly change the ranking otherwise.
         */
        weights: {
            saturation: 0.6,
            operationalPressure: 0.25,
            passengerGrowth: 0.15
        }
    },

    /**
     * Size groups of the airports. Each number is the smallest share of all the departing
     * passengers in the country, in percent, that puts an airport in the group. An airport
     * under the last one is "very small".
     *
     * These are the limits of the FAA, and not our own choice. The FAA calls the groups
     * large hub, medium hub, small hub and nonhub.
     * Source: https://www.faa.gov/airports/planning_capacity/categories
     * The exact limits are in the law: https://www.law.cornell.edu/uscode/text/49/47102
     */
    airportSizeGroups: {
        largeFrom: 1,
        mediumFrom: 0.25,
        smallFrom: 0.05
    },

    /** The list of candidates for expansion that answers a question. */
    expansionCandidates: {
        /** Departing passengers in a year. In smaller airports a few flights change the whole score. */
        minPassengers: 100_000,

        /** Number of airports in the answer, when the question does not ask for another number. */
        defaultLimit: 10,

        /** The largest number of airports one question can ask for. */
        maxLimit: 50
    },

    /** The detailed numbers of the airports that a question names. */
    airportDetails: {
        /** The largest number of airports in one comparison. */
        maxAirports: 10
    }
};
