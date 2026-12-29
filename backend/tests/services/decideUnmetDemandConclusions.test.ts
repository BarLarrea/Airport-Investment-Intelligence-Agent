import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { UnmetDemandSigns } from "../../src/services/findUnmetDemand.js";
import { decideUnmetDemandConclusions } from "../../src/services/decideUnmetDemandConclusions.js";

const national = {
    cancelledPercent: 2,
    cancelledByAirSystemPercent: 0.4,
    nasDelayMinutesPerArrival: 4,
    nearlyFullPercent: 7
};

/** An airport with long delays and nearly full routes, but few cancellations. */
const airport: UnmetDemandSigns = {
    faaCode: "SFO",
    name: "SAN FRANCISCO INTL",
    percentiles: null,
    cancellations: {
        plannedArrivals: 1000,
        cancelled: 10,
        cancelledPercent: 1,
        cancelledByAirSystem: 3,
        cancelledByAirSystemPercent: 0.3
    },
    operationalPressure: {
        score: 50,
        averageExcessTaxiMinutes: 7,
        nasDelayMinutesPerArrival: 11
    },
    nearlyFullFlights: { flights: 10000, nearlyFullFlights: 1100, nearlyFullPercent: 11 },
    runwayClosures: [],
    nasDelayOnClosureDays: null
};

describe("decideUnmetDemandConclusions", () => {
    test("compares each sign with the average of the whole country", () => {
        assert.deepEqual(decideUnmetDemandConclusions(airport, national), {
            cancellations: "notAbove",
            airTrafficDelays: "above",
            nearlyFullFlights: "above",
            clearestSign: "airTrafficDelays",
            closureEffect: "unknown"
        });
    });

    test("prefers the cancellations as the clearest sign", () => {
        const cancellations = { ...airport.cancellations!, cancelledByAirSystemPercent: 0.5 };
        const conclusions = decideUnmetDemandConclusions({ ...airport, cancellations }, national);
        assert.equal(conclusions.clearestSign, "cancellations");
    });

    test("separates missing data from a low number", () => {
        const withoutFlights = { ...airport, cancellations: null, operationalPressure: null };
        const conclusions = decideUnmetDemandConclusions(withoutFlights, national);
        assert.equal(conclusions.cancellations, "unknown");
        assert.equal(conclusions.airTrafficDelays, "unknown");
        assert.equal(conclusions.clearestSign, "nearlyFullFlights");
    });

    // The average of the whole country is 4 minutes.
    const closures = [
        { closureDays: 15, otherDays: 7, effect: "partial" },
        { closureDays: 15, otherDays: 3, effect: "added" },
        { closureDays: 5, otherDays: 7, effect: "none" },
        { closureDays: null, otherDays: 7, effect: "unknown" }
    ];
    for (const { closureDays, otherDays, effect } of closures) {
        test(`${closureDays} minutes on closure days and ${otherDays} on the others: ${effect}`, () => {
            const nasDelayOnClosureDays = {
                minutesOnClosureDays: closureDays,
                minutesOnOtherDays: otherDays
            };
            const conclusions = decideUnmetDemandConclusions(
                { ...airport, nasDelayOnClosureDays },
                national
            );
            assert.equal(conclusions.closureEffect, effect);
        });
    }
});
