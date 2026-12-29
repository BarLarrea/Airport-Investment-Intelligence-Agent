import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { calculateSizeGroup } from "../../../src/analytics/metrics/calculateSizeGroup.js";

describe("calculateSizeGroup", () => {
    test("puts an airport exactly on a limit in the larger group", () => {
        assert.equal(calculateSizeGroup(1), "large");
        assert.equal(calculateSizeGroup(0.25), "medium");
        assert.equal(calculateSizeGroup(0.05), "small");
    });

    test("puts an airport just under a limit in the smaller group", () => {
        assert.equal(calculateSizeGroup(0.999), "medium");
        assert.equal(calculateSizeGroup(0.249), "small");
        assert.equal(calculateSizeGroup(0.049), "very small");
    });
});
