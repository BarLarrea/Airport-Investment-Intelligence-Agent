import path from "node:path";
import { appConfig } from "../../config/appConfig.js";

/** Settings of the FAA airports source (NTAD Aviation Facilities). */
export const faaAirportsConfig = {
    arcgisLayerUrl:
        "https://services.arcgis.com/xOi1kZaI0eWDREZv/arcgis/rest/services/NTAD_Aviation_Facilities/FeatureServer/0",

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
    ],

    timeoutMs: 30000,
    rawFile: path.join(appConfig.rawDataDir, "faa", "airports.json")
};
