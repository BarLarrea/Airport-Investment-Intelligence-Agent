import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { roundNumbers } from "../../../src/analytics/services/roundNumbers.js";

describe("roundNumbers", () => {
    test("rounds the numbers at every level, and leaves the rest", () => {
        const result = {
            period: { from: "2025-10" },
            airports: [{ faaCode: "LAX", score: 52.7891, passengers: 35_825_111, rank: null }],
            growth: -3.4977
        };
        assert.deepEqual(roundNumbers(result), {
            period: { from: "2025-10" },
            airports: [{ faaCode: "LAX", score: 52.79, passengers: 35_825_111, rank: null }],
            growth: -3.5
        });
    });

    test("keeps three digits in a number below 1", () => {
        assert.deepEqual(roundNumbers([0.04863, 0.999, 1.2345]), [0.049, 0.999, 1.23]);
    });

    test("does not change the original result", () => {
        const result = { score: 52.7891 };
        roundNumbers(result);
        assert.equal(result.score, 52.7891);
    });
});
