// BTS offers its tables through download forms on its TranStats website, one form
// page per table, so the requests here read and submit such a form.

import { isValidZip } from "./isValidZip.js";

/** Settings of one BTS download. */
type BtsDownload = {
    formUrl: string;
    fields: string[];
    /** Name of the data file that the ZIP file must hold. */
    csvFileName: string;
    /** One year, or "All" for a table that is not split by year. */
    year: string;
    /** One month number, or "All" for a full year. */
    month: string;
    /**
     * The "Prezipped File" option of the form. For the on-time table it returns a
     * much larger ready-made file with all the columns, so it is turned off there.
     */
    prezipped: boolean;
    timeoutMs: number;
};

/**
 * Downloads one BTS table and returns the ZIP file exactly as received.
 * Throws if a request fails or BTS does not return a valid ZIP file.
 */
export async function fetchBtsZip(download: BtsDownload): Promise<Uint8Array> {
    const timeoutSignal = AbortSignal.timeout(download.timeoutMs);

    // 1. Read the form page.
    const pageRes = await fetch(download.formUrl, { signal: timeoutSignal });
    if (!pageRes.ok) {
        throw new Error(`BTS form page returned HTTP ${pageRes.status}`);
    }
    const html = await pageRes.text();
    const cookies = readCookies(pageRes);

    // 2. Fill in the form.
    const form = new URLSearchParams({
        __VIEWSTATE: readHiddenField(html, "__VIEWSTATE"),
        __VIEWSTATEGENERATOR: readHiddenField(html, "__VIEWSTATEGENERATOR"),
        __EVENTVALIDATION: readHiddenField(html, "__EVENTVALIDATION"),
        cboGeography: "All",
        cboYear: download.year,
        cboPeriod: download.month,
        btnDownload: "Download"
    });
    if (download.prezipped) {
        form.set("chkDownloadZip", "on");
    }
    for (const field of download.fields) {
        form.set(field, "on");
    }

    // 3. Submit the form and receive the file. BTS accepts the form only with
    // the cookies of the page it came from.
    const fileRes = await fetch(download.formUrl, {
        method: "POST",
        headers: { Cookie: cookies },
        body: form,
        signal: timeoutSignal
    });
    if (!fileRes.ok) {
        throw new Error(`BTS download returned HTTP ${fileRes.status} (year: ${download.year})`);
    }

    // BTS answers a rejected form with HTTP 200 and the form page instead of a file.
    const contentType = fileRes.headers.get("content-type") ?? "";
    if (!contentType.includes("zip")) {
        throw new Error(
            `BTS returned ${contentType} instead of a ZIP file (year: ${download.year})`
        );
    }

    const zipFile = await fileRes.bytes();
    if (!isValidZip(zipFile, download.csvFileName)) {
        throw new Error(
            `BTS returned a damaged ZIP file (year: ${download.year}, month: ${download.month})`
        );
    }
    return zipFile;
}

/** Returns the value of a hidden field in the BTS form page. */
function readHiddenField(html: string, fieldName: string): string {
    const pattern = new RegExp(`name="${fieldName}"[^>]*value="([^"]*)"`);
    const match = html.match(pattern);
    const value = match?.[1];
    if (value === undefined) {
        throw new Error(`BTS form has no field ${fieldName}`);
    }
    return value;
}

/** Returns the cookies that a response set, in the format of a Cookie request header. */
function readCookies(res: Response): string {
    const setCookieHeaders = res.headers.getSetCookie();
    const cookies = setCookieHeaders.map((header) => header.split(";")[0]);
    return cookies.join("; ");
}
