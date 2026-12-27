/** Business settings and analysis policy shared by all data sources. */
export const businessConfig = {
    /** Calendar years of traffic data the analysis covers. */
    trafficYears: [2024, 2025, 2026],

    /**
     * Largest difference in latitude and in longitude, in degrees, at which a BTS
     * code and an FAA airport are the same airport. 0.02 degrees is up to 1.4 miles.
     */
    airportMatchToleranceDegrees: 0.02
};
