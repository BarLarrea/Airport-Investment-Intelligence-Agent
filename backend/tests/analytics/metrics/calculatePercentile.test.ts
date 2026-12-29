import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { calculatePercentile } from "../../../src/analytics/metrics/calculatePercentile.js";

describe("calculatePercentile", () => {
    test("returns the percent of the scores that are lower", () => {
        assert.equal(calculatePercentile(40, [10, 20, 30, 40]), 75);
        assert.equal(calculatePercentile(10, [10, 20, 30, 40]), 0);
    });

    test("does not count equal scores as lower", () => {
        assert.equal(calculatePercentile(20, [10, 20, 20, 30]), 25);
    });

    test("rounds down, so it never reaches 100", () => {
        const scores = Array.from({ length: 300 }, (_, index) => index);
        assert.equal(calculatePercentile(299, scores), 99);
    });

    test("leaves out airports without a score", () => {
        assert.equal(calculatePercentile(20, [10, null, 20, null]), 50);
    });

    test("returns null without a score, or without scores to compare with", () => {
        assert.equal(calculatePercentile(null, [10, 20]), null);
        assert.equal(calculatePercentile(20, [null]), null);
    });
});
