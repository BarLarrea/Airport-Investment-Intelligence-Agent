import assert from "node:assert/strict";
import { afterEach, describe, mock, test } from "node:test";
import { dotFaresConfig } from "../../../../src/config/sources/dotFaresConfig.js";
import { fetchDotFares } from "../../../../src/etl/extract/dot/dotFaresClient.js";

/** Replaces fetch with one that answers every request with the given body and status. */
function mockFetchResponse(body: string, status = 200) {
    return mock.method(
        globalThis,
        "fetch",
        async () => new Response(body, { status })
    );
}

describe("fetchDotFares", () => {
    afterEach(() => {
        mock.restoreAll();
    });

    test("returns the response body unchanged and sends the configured query", async () => {
        const body = '[{"year":"2026","airport_1":"SFO","airport_2":"BOS","fare":"332.5"}]';
        const fetchMock = mockFetchResponse(body);

        const raw = await fetchDotFares();

        assert.equal(raw, body);
        const requestArgument = fetchMock.mock.calls[0]?.arguments[0];
        const params = new URL(String(requestArgument)).searchParams;
        assert.equal(params.get("$select"), dotFaresConfig.fields.join(","));
        assert.equal(params.get("$where"), "year >= 2024");
        assert.equal(params.get("$limit"), String(dotFaresConfig.maxRows));
    });

    test("fails when the response has no fares", async () => {
        mockFetchResponse("[]");

        await assert.rejects(fetchDotFares(), /no fares/);
    });

    test("fails when the response may hold only part of the fares", async () => {
        const rows = Array.from({ length: dotFaresConfig.maxRows }, () => ({}));
        mockFetchResponse(JSON.stringify(rows));

        await assert.rejects(fetchDotFares(), /only part of the fares/);
    });

    test("fails on an HTTP error status", async () => {
        mockFetchResponse("Server error", 500);

        await assert.rejects(fetchDotFares(), /HTTP 500/);
    });
});
