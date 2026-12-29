// Lets the model ask how the flights out of some airports are divided by distance.
// It describes the operation to the model, checks what the model sent, and calls the service.

import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { businessConfig } from "../../config/businessConfig.js";
import {
    findFlightDistances,
    type FlightDistancesResult
} from "../../analytics/services/findFlightDistances.js";

const { maxAirports } = businessConfig.airportDetails;
const { shortUpToMiles, mediumUpToMiles } = businessConfig.flightDistance;

// What the model may send. The same definition is shown to the model and checks its input.
const inputSchema = z
    .strictObject({
        airports: z
            .array(z.string().regex(/^[A-Z0-9]{3,4}$/))
            .min(1)
            .max(maxAirports)
            .describe('FAA airport codes in capital letters, such as ["ANC"].'),
        shortUpToMiles: z
            .number()
            .positive()
            .default(shortUpToMiles)
            .describe(
                "The longest short flight, in miles. Send it only when the user asks for another limit."
            ),
        mediumUpToMiles: z
            .number()
            .positive()
            .default(mediumUpToMiles)
            .describe(
                "The longest medium flight, in miles. Every longer flight is long. Send it only when " +
                    "the user asks for another limit, such as 3000 for flights above 3,000 miles."
            )
    })
    .refine((input) => input.shortUpToMiles < input.mediumUpToMiles, {
        message: "shortUpToMiles must be lower than mediumUpToMiles"
    });

export const flightDistancesTool = {
    definition: {
        name: "findFlightDistances",
        description:
            "Divides the flights out of specific US airports by distance. Use it for questions " +
            "about short-haul, medium-haul or long-haul flights, or about flights above or below " +
            "some distance. Returns the number and the percent of short, medium and long flights, " +
            "for all the departing flights together, for scheduled passenger flights and for cargo " +
            "flights, and the limits that were used. " +
            "Codes without departing flights are returned separately.",
        // "input" leaves the fields with a default optional for the model.
        input_schema: z.toJSONSchema(inputSchema, {
            io: "input"
        }) as Anthropic.Tool.InputSchema
    },

    /** Throws a ZodError when the input is not allowed, before anything is calculated. */
    async run(input: unknown): Promise<FlightDistancesResult> {
        const toolInput = inputSchema.parse(input);
        const limits = {
            shortUpToMiles: toolInput.shortUpToMiles,
            mediumUpToMiles: toolInput.mediumUpToMiles
        };
        return findFlightDistances(toolInput.airports, limits);
    }
};
