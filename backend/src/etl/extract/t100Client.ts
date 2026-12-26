// BTS offers the T-100 table through a download form on the TranStats website,
// so the requests here read and submit that form.

import { t100Config } from "../../config/sources/t100Config.js";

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

/**
 * Downloads one full year of T-100 data and returns the ZIP file exactly as received.
 * Throws if a request fails or BTS does not return a ZIP file.
 */
export async function fetchT100Year(year: number): Promise<Uint8Array> {
    const formUrl = t100Config.downloadFormUrl;
    const timeoutSignal = AbortSignal.timeout(t100Config.timeoutMs);

    // 1. Read the form page.
    const pageRes = await fetch(formUrl, { signal: timeoutSignal });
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
        cboYear: String(year),
        cboPeriod: "All",
        chkDownloadZip: "on",
        btnDownload: "Download"
    });
    for (const field of t100Config.fields) {
        form.set(field, "on");
    }

    // 3. Submit the form and receive the file. BTS accepts the form only with
    // the cookies of the page it came from.
    const fileRes = await fetch(formUrl, {
        method: "POST",
        headers: { Cookie: cookies },
        body: form,
        signal: timeoutSignal
    });
    if (!fileRes.ok) {
        throw new Error(
            `BTS download for ${year} returned HTTP ${fileRes.status}`
        );
    }

    // BTS answers a rejected form with HTTP 200 and the form page instead of a file.
    const contentType = fileRes.headers.get("content-type") ?? "";
    if (!contentType.includes("zip")) {
        throw new Error(
            `BTS returned ${contentType} instead of a ZIP file for ${year}`
        );
    }
    return fileRes.bytes();
}
