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
            clearestSign: "airTrafficDelays",
            closureEffect: "unknown"
        });
    });

    test("prefers the cancellations as the clearest sign", () => {
        const manyCancellations = { ...airport, cancelledByAirSystemPercent: 0.5 };
        const conclusions = decideUnmetDemandConclusions(manyCancellations, national, null);
        assert.equal(conclusions.clearestSign, "cancellations");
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
        assert.equal(conclusions.clearestSign, "nearlyFullFlights");
    });

    // The average of the whole country is 4 minutes.
    const closures = [
        { minutesOnClosureDays: 15, minutesOnOtherDays: 7, effect: "partial" },
        { minutesOnClosureDays: 15, minutesOnOtherDays: 3, effect: "added" },
        { minutesOnClosureDays: 5, minutesOnOtherDays: 7, effect: "none" },
        { minutesOnClosureDays: null, minutesOnOtherDays: 7, effect: "unknown" }
    ];
    for (const { effect, ...closureDays } of closures) {
        const { minutesOnClosureDays, minutesOnOtherDays } = closureDays;
        test(`${minutesOnClosureDays} minutes on closure days and ${minutesOnOtherDays} on the others: ${effect}`, () => {
            const conclusions = decideUnmetDemandConclusions(airport, national, closureDays);
            assert.equal(conclusions.closureEffect, effect);
        });
    }
});
