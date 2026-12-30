import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { decideUnmetDemandConclusions } from "../../../../src/analytics/metrics/unmetDemand/decideUnmetDemandConclusions.js";

const national = {
    cancelledByAirSystemPercent: 0.4,
    nasDelayMinutesPerArrival: 4,
    nearlyFullPercent: 7
};

/** An airport with long delays and nearly full routes, but few cancellations. */
const airport = {
    cancelledByAirSystemPercent: 0.3,
    nasDelayMinutesPerArrival: 11,
    nearlyFullPercent: 11
};

describe("decideUnmetDemandConclusions", () => {
    test("compares each sign with the average of the whole country", () => {
        assert.deepEqual(decideUnmetDemandConclusions(airport, national, null), {
            cancellations: "notAbove",
            airTrafficDelays: "above",
            nearlyFullFlights: "above",
            delaysOnClosureDays: "unknown",
            delaysOnOtherDays: "unknown"
        });
    });

    test("separates missing data from a low number", () => {
        const withoutFlights = {
            ...airport,
            cancelledByAirSystemPercent: null,
            nasDelayMinutesPerArrival: null
        };
        const conclusions = decideUnmetDemandConclusions(withoutFlights, national, null);
        assert.equal(conclusions.cancellations, "unknown");
        assert.equal(conclusions.airTrafficDelays, "unknown");
        assert.equal(conclusions.nearlyFullFlights, "above");
    });

    // The average of the whole country is 4 minutes.
    const closures = [
        { closureMinutes: 15, otherMinutes: 7, onClosureDays: "longer", onOtherDays: "above" },
        { closureMinutes: 15, otherMinutes: 3, onClosureDays: "longer", onOtherDays: "notAbove" },
        { closureMinutes: 5, otherMinutes: 7, onClosureDays: "notLonger", onOtherDays: "above" },
        { closureMinutes: null, otherMinutes: 7, onClosureDays: "unknown", onOtherDays: "above" }
    ];
    for (const { closureMinutes, otherMinutes, onClosureDays, onOtherDays } of closures) {
        test(`${closureMinutes} minutes on closure days and ${otherMinutes} on the others: ${onClosureDays}, ${onOtherDays}`, () => {
            const closureDays = {
                minutesOnClosureDays: closureMinutes,
                minutesOnOtherDays: otherMinutes
            };
            const conclusions = decideUnmetDemandConclusions(airport, national, closureDays);
            assert.equal(conclusions.delaysOnClosureDays, onClosureDays);
            assert.equal(conclusions.delaysOnOtherDays, onOtherDays);
        });
    }
});
