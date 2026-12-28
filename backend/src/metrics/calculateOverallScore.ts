// Calculates the overall score of every airport, for ranking them:
// 1. Calculates the three scores: saturation, operational pressure and passenger growth.
// 2. Combines them into one score. The weights are in `businessConfig`.
// A high score shows a strong need compared with the size of the airport. It does not
// include costs or income, so it does not prove that an investment is profitable.

import type { DuckDBConnection } from "@duckdb/node-api";
import { businessConfig } from "../config/businessConfig.js";
import { calculateOperationalPressure } from "./operationalPressure/calculateOperationalPressure.js";
import { calculatePassengerGrowth } from "./passengerGrowth/calculatePassengerGrowth.js";
import { calculateSaturation } from "./saturation/calculateSaturation.js";

/** The three scores, from 0 to 100, before the weights. Null when the data is missing. */
export interface OverallScoreParts {
    saturation: number;
    operationalPressure: number | null;
    passengerGrowth: number | null;
}

export interface AirportOverallScore {
    faaCode: string;
    /** From 0 to 100, or null when one of the three scores is missing. */
    score: number | null;
    scoreParts: OverallScoreParts;
    /** Why the airport has no score, one sentence for each missing part. Empty when it has a score. */
    missingData: string[];
    /** Departing passengers in the period. Shows the size of the airport, and is not part of the score. */
    passengers: number;
}

export interface OverallScores {
    period: { from: string; to: string };
    airports: AirportOverallScore[];
}

/** Returns all the airports with scheduled passenger flights, from the highest score to the lowest. */
export async function calculateOverallScore(
    connection: DuckDBConnection
): Promise<OverallScores> {
    const { months } = businessConfig.overallScore;

    const saturation = await calculateSaturation(connection);
    const operationalPressure = await calculateOperationalPressure(connection);
    const passengerGrowth = await calculatePassengerGrowth(connection);

    const pressureScores = new Map(
        operationalPressure.airports.map((airport) => [airport.faaCode, airport.score])
    );
    const growthScores = new Map(
        passengerGrowth.airports.map((airport) => [airport.faaCode, airport.score])
    );

    const airports = saturation.map((airport) => {
        const scoreParts = {
            saturation: airport.score,
            operationalPressure: pressureScores.get(airport.faaCode) ?? null,
            passengerGrowth: growthScores.get(airport.faaCode) ?? null
        };
        return {
            faaCode: airport.faaCode,
            score: combineScores(scoreParts),
            scoreParts,
            missingData: explainMissingData(scoreParts),
            passengers: airport.passengers
        };
    });

    // Airports without a score are last. The same score is ordered by the airport code.
    airports.sort(
        (a, b) => (b.score ?? -1) - (a.score ?? -1) || (a.faaCode < b.faaCode ? -1 : 1)
    );

    return {
        period: { from: months[0]!, to: months[months.length - 1]! },
        airports
    };
}

/** Gives the reason for each missing score, so the agent does not have to guess it. */
function explainMissingData(parts: OverallScoreParts): string[] {
    const reasons: string[] = [];
    if (parts.operationalPressure === null) {
        reasons.push(
            "Not enough on-time flight data from the large airlines, so operational pressure is unknown"
        );
    }
    if (parts.passengerGrowth === null) {
        reasons.push("No passengers in the previous year, so passenger growth is unknown");
    }
    return reasons;
}

/** Returns null when a score is missing, because a partial score cannot be compared with a full one. */
function combineScores(parts: OverallScoreParts): number | null {
    const { saturation, operationalPressure, passengerGrowth } = parts;
    if (operationalPressure === null || passengerGrowth === null) {
        return null;
    }
    const { weights } = businessConfig.overallScore;
    return (
        weights.saturation * saturation +
        weights.operationalPressure * operationalPressure +
        weights.passengerGrowth * passengerGrowth
    );
}
