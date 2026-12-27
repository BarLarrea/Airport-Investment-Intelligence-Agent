/** Business settings and analysis policy shared by all data sources. */
export const businessConfig = {
    /** Calendar years of traffic data the analysis covers. */
    trafficYears: [2024, 2025, 2026],

    /** Months of single-flight data, for delays and congestion: the latest full year of traffic data. */
    onTimeMonths: [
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
    ],

    /**
     * Largest difference in latitude and in longitude, in degrees, at which a BTS
     * code and an FAA airport are the same airport. 0.02 degrees is up to 1.4 miles.
     */
    airportMatchToleranceDegrees: 0.02
};
