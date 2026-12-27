import assert from "node:assert/strict";
import { afterEach, describe, mock, test } from "node:test";
import { faaAirportsConfig } from "../../../../src/config/sources/faaAirportsConfig.js";
import { fetchAirportsRaw } from "../../../../src/etl/extract/faa/faaAirportsClient.js";

/** Replaces fetch with one that answers every request with the given body and status. */
function mockFetchResponse(body: string, status = 200) {
    return mock.method(
        globalThis,
        "fetch",
        async () => new Response(body, { status })
    );
}

describe("fetchAirportsRaw", () => {
    afterEach(() => {
        mock.restoreAll();
    });

    test("returns the response body unchanged and sends the configured query", async () => {
        const body = '{"features":[{"attributes":{"ARPT_ID":"BHM"}}]}';
        const fetchMock = mockFetchResponse(body);

        const raw = await fetchAirportsRaw();

        assert.equal(raw, body);
        const requestArgument = fetchMock.mock.calls[0]?.arguments[0];
        const requestedUrl = new URL(String(requestArgument));
        const params = requestedUrl.searchParams;
        const expectedFields = faaAirportsConfig.fields.join(",");
        assert.equal(params.get("where"), faaAirportsConfig.filter);
        assert.equal(params.get("outFields"), expectedFields);
        assert.equal(params.get("f"), "json");
    });

    test("fails when ArcGIS reports an error inside an HTTP 200 response", async () => {
        mockFetchResponse(
            '{"error":{"code":400,"message":"Invalid query parameters."}}'
        );

        await assert.rejects(fetchAirportsRaw(), /FAA error/);
    });

    test("fails when the response holds only part of the airports", async () => {
        mockFetchResponse('{"features":[],"exceededTransferLimit":true}');

        await assert.rejects(fetchAirportsRaw(), /only part of the airports/);
    });

    test("fails on an HTTP error status", async () => {
        mockFetchResponse("Server error", 500);

        await assert.rejects(fetchAirportsRaw(), /HTTP 500/);
    });

    test("fails when the response is not JSON", async () => {
        mockFetchResponse("<html>Service unavailable</html>");

        await assert.rejects(fetchAirportsRaw(), SyntaxError);
    });
});
