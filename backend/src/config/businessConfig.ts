/** Business rules: which data we pull. */
export const businessConfig = {
    faaFacilities: {
        /** Keeps only airports with an FAA Part 139 (commercial service) certificate. */
        filter: "FAR_139_TYPE_CODE <> ''",

        /** Columns to request from the FAA layer. */
        fields: [
            "SITE_NO",
            "ARPT_ID",
            "ICAO_ID",
            "ARPT_NAME",
            "CITY",
            "STATE_CODE",
            "LAT_DECIMAL",
            "LONG_DECIMAL",
            "FACILITY_USE_CODE",
            "FAR_139_TYPE_CODE",
            "EFF_DATE"
        ]
    }
};
