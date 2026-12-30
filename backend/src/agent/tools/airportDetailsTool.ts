// Lets the model ask for the detailed numbers of the airports in the question.
// It describes the operation to the model, checks what the model sent, and calls the service.

import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { businessConfig } from "../../config/businessConfig.js";
import {
    findAirportDetails,
    type AirportDetailsResult
} from "../../analytics/services/findAirportDetails.js";

const { maxAirports } = businessConfig.airportDetails;
const { minPassengers } = businessConfig.expansionCandidates;
const { intensityStartsAt, saturatedMonthFrom } = businessConfig.saturation;

// What the model may send. The same definition is shown to the model and checks its input.
const inputSchema = z.strictObject({
    airports: z
        .array(z.string().regex(/^[A-Z0-9]{3,4}$/))
        .min(1)
        .max(maxAirports)
        .describe('FAA airport codes in capital letters, such as ["LAX", "SNA"].')
});

export const airportDetailsTool = {
    definition: {
        name: "findAirportDetails",
        description:
            "Returns the detailed numbers of specific US airports. Use it to compare airports " +
            "that the user named, or to explain one of them: how congested it is, how much it " +
            "grew, or how full its flights are. Returns for each airport: " +
            "operational pressure (the excess minutes are the average minutes that a flight loses " +
            "while taxiing, compared with the fastest trips at the same airport. NAS delay is the delay " +
            "caused by the aviation system: heavy traffic, air traffic control or weather that is not " +
            "extreme. The busiest hours in local time are compared with the other hours), " +
            "passenger growth (the change in passengers, seats and flights from the previous " +
            "year, in percent), saturation (occupancy is the percent of seats that were occupied, " +
            `intensity shows from 0 to 100 how far the months rose above ${intensityStartsAt}% occupancy, and ` +
            `persistence is the percent of the months in which a route had at least ${saturatedMonthFrom}% occupancy), ` +
            "the score and percentile of each one, the overall score, the rank in the whole " +
            "United States, the size group and the departing passengers. " +
            `Airports with fewer than ${minPassengers} departing passengers are not ranked, so ` +
            "they have no overall score, percentiles or size group. " +
            "Codes without scheduled passenger flights are returned separately.",
        input_schema: z.toJSONSchema(inputSchema) as Anthropic.Tool.InputSchema
    },

    /** Throws a ZodError when the input is not allowed, before anything is calculated. */
    async run(input: unknown): Promise<AirportDetailsResult> {
        const toolInput = inputSchema.parse(input);
        return findAirportDetails(toolInput.airports);
    }
};
