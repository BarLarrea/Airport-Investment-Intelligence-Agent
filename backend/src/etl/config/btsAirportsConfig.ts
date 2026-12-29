import path from "node:path";
import { appConfig } from "../../config/appConfig.js";

/** Settings of the BTS airport list (the Master Coordinate table). */
export const btsAirportsConfig = {
    /** Download form page. It is read with GET and submitted with POST. */
    downloadFormUrl:
        "https://www.transtats.bts.gov/DL_SelectFields.aspx?gnoyr_VQ=FLL&QO_fu146_anzr=N8vn6v10%20f722146%20gnoyr5",

    /**
     * Columns to request. A code can have several rows, one for each period
     * between its start and thru dates.
     */
    fields: [
        "AIRPORT",
        "DISPLAY_AIRPORT_NAME",
        "DISPLAY_AIRPORT_CITY_NAME_FULL",
        "LATITUDE",
        "LONGITUDE",
        "AIRPORT_START_DATE",
        "AIRPORT_THRU_DATE"
    ],

    timeoutMs: 180000,
    rawFile: path.join(appConfig.rawDataDir, "bts", "airports.zip"),

    /** Name of the data file inside the ZIP file. */
    csvFileName: "T_MASTER_CORD.csv"
};
