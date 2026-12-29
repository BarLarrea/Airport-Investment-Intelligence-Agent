import path from "node:path";
import { appConfig } from "../../config/appConfig.js";

/** Settings of the BTS T-100 Segment (All Carriers) source. */
export const t100Config = {
    /** Download form page. It is read with GET and submitted with POST. */
    downloadFormUrl:
        "https://www.transtats.bts.gov/DL_SelectFields.aspx?QO_fu146_anzr=Nv4+Pn44vr45&gnoyr_VQ=FMG",

    /** Columns to request from the T-100 table. */
    fields: [
        "YEAR",
        "MONTH",
        "ORIGIN",
        "DEST",
        "DEST_CITY_NAME",
        "UNIQUE_CARRIER",
        "CLASS",
        "DISTANCE",
        "DEPARTURES_PERFORMED",
        "SEATS",
        "PASSENGERS"
    ],

    timeoutMs: 600000,

    /** Folder that holds one ZIP file per year. */
    rawDir: path.join(appConfig.rawDataDir, "bts", "t100"),

    /** Name of the data file inside each ZIP file. */
    csvFileName: "T_T100_SEGMENT_ALL_CARRIER.csv"
};
