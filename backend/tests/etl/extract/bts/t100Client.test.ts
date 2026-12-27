import assert from "node:assert/strict";
import { afterEach, describe, mock, test } from "node:test";
import { strToU8, zipSync } from "fflate";
import { t100Config } from "../../../../src/config/sources/t100Config.js";
import { fetchT100Year } from "../../../../src/etl/extract/bts/t100Client.js";

const FORM_PAGE = `
    <input type="hidden" name="__VIEWSTATE" id="__VIEWSTATE" value="state+1/=" />
    <input type="hidden" name="__VIEWSTATEGENERATOR" id="__VIEWSTATEGENERATOR" value="generator" />
    <input type="hidden" name="__EVENTVALIDATION" id="__EVENTVALIDATION" value="validation" />
`;

/** Replaces fetch: GET returns the form page, and POST returns the given download response. */
function mockBts(formPage: string, downloadResponse: Response) {
    return mock.method(globalThis, "fetch", async (_url: unknown, options?: RequestInit) => {
        if (options?.method === "POST") {
            return downloadResponse;
        }
        const headers = new Headers();
        headers.append("Set-Cookie", "session=abc; path=/; HttpOnly");
        headers.append("Set-Cookie", "server=xyz; path=/");
        return new Response(formPage, { headers });
    });
}

describe("fetchT100Year", () => {
    afterEach(() => {
        mock.restoreAll();
    });

    test("returns the ZIP file unchanged and submits the form for the requested year", async () => {
        const zipBytes = zipSync({ [t100Config.csvFileName]: strToU8("ORIGIN\nSFO\n") });
        const zipResponse = new Response(zipBytes, {
            headers: { "Content-Type": "application/zip" }
        });
        const fetchMock = mockBts(FORM_PAGE, zipResponse);

        const zipFile = await fetchT100Year(2025);

        assert.deepEqual(zipFile, zipBytes);
        const submitOptions = fetchMock.mock.calls[1]?.arguments[1];
        const headers = new Headers(submitOptions?.headers);
        assert.equal(headers.get("Cookie"), "session=abc; server=xyz");
        const form = new URLSearchParams(String(submitOptions?.body));
        assert.equal(form.get("cboYear"), "2025");
        assert.equal(form.get("cboPeriod"), "All");
        assert.equal(form.get("__VIEWSTATE"), "state+1/=");
        assert.equal(form.get("__VIEWSTATEGENERATOR"), "generator");
        assert.equal(form.get("__EVENTVALIDATION"), "validation");
        for (const field of t100Config.fields) {
            assert.equal(form.get(field), "on", `${field} was not requested`);
        }
    });

    test("fails when BTS returns a page instead of a ZIP file", async () => {
        const pageResponse = new Response(FORM_PAGE, {
            headers: { "Content-Type": "text/html" }
        });
        mockBts(FORM_PAGE, pageResponse);

        await assert.rejects(fetchT100Year(2025), /instead of a ZIP file/);
    });

    test("fails when the ZIP file is damaged", async () => {
        const zipBytes = zipSync({ [t100Config.csvFileName]: strToU8("ORIGIN\nSFO\n") });
        const damagedResponse = new Response(zipBytes.slice(0, 20), {
            headers: { "Content-Type": "application/zip" }
        });
        mockBts(FORM_PAGE, damagedResponse);

        await assert.rejects(fetchT100Year(2025), /damaged ZIP file/);
    });

    test("fails when a hidden field is missing from the form", async () => {
        mockBts("<html></html>", new Response());

        await assert.rejects(fetchT100Year(2025), /no field __VIEWSTATE/);
    });

    test("fails when the download returns an HTTP error status", async () => {
        const errorResponse = new Response("Server error", { status: 500 });
        mockBts(FORM_PAGE, errorResponse);

        await assert.rejects(fetchT100Year(2025), /HTTP 500/);
    });
});
