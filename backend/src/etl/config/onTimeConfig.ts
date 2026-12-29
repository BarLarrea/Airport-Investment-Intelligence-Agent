import path from "node:path";
import { appConfig } from "../../config/appConfig.js";

/** Settings of the BTS on-time source (Marketing Carrier On-Time Performance), one row per flight. */
export const onTimeConfig = {
    /** Download form page. It is read with GET and submitted with POST. */
    downloadFormUrl:
        "https://www.transtats.bts.gov/DL_SelectFields.aspx?gnoyr_VQ=FGK&QO_fu146_anzr=b0-gvzr",

    /** Columns to request. CRS times are the scheduled times, in local time (hhmm). */
    fields: [
        "FL_DATE",
        "OP_UNIQUE_CARRIER",
        "ORIGIN",
        "DEST",
        "CRS_DEP_TIME",
        "DEP_TIME",
        "DEP_DELAY",
        "DEP_DEL15",
        "TAXI_OUT",
        "TAXI_IN",
        "CRS_ARR_TIME",
        "ARR_TIME",
        "ARR_DELAY",
        "ARR_DEL15",
        "CANCELLED",
        "CANCELLATION_CODE",
        "DIVERTED",
        "CARRIER_DELAY",
        "WEATHER_DELAY",
        "NAS_DELAY",
        "SECURITY_DELAY",
        "LATE_AIRCRAFT_DELAY",
        "DUP"
    ],

    /** Time limit for one month. BTS prepares the file for about a minute before sending it. */
    timeoutMs: 600000,

    /** Number of months that are downloaded at the same time. */
    parallelDownloads: 4,

    /** Folder that holds one ZIP file per month. */
    rawDir: path.join(appConfig.rawDataDir, "bts", "on_time"),

    /** Name of the data file inside each ZIP file. */
    csvFileName: "T_ONTIME_MARKETING.csv"
};
