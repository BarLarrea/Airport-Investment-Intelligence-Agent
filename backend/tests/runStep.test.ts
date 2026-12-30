import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { runStep } from "../src/runStep.js";

describe("runStep", () => {
    test("returns the result of the step", async () => {
        const result = await runStep("Adding", async () => 2 + 3);
        assert.equal(result, 5);
    });

    test("names the step and explains a timeout", async () => {
        const slowStep = async () => {
            throw new DOMException("The operation was aborted due to timeout", "TimeoutError");
        };
        await assert.rejects(
            runStep("Downloading the BTS airport list", slowStep),
            /^Error: Downloading the BTS airport list .*\nReason: The website did not answer in time/
        );
    });

    test("shows the details behind a failed connection", async () => {
        const offlineStep = async () => {
            throw new TypeError("fetch failed", { cause: new Error("getaddrinfo ENOTFOUND") });
        };
        await assert.rejects(
            runStep("Downloading the BTS airport list", offlineStep),
            /Downloading the BTS airport list .*\nReason: Could not connect to the website: getaddrinfo ENOTFOUND/
        );
    });

    test("keeps the message of any other error", async () => {
        const failingStep = async () => {
            throw new Error("FAA returned HTTP 503");
        };
        await assert.rejects(
            runStep("Downloading the FAA airport list", failingStep),
            /Reason: FAA returned HTTP 503/
        );
    });
});
