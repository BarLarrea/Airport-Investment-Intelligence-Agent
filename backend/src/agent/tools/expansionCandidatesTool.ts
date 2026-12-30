// Lets the model ask for the list of candidates for expansion.
// It describes the operation to the model, checks what the model sent, and calls the
// service. The ranking itself is calculated by the service.

import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { businessConfig } from "../../config/businessConfig.js";
import {
    findExpansionCandidates,
    type ExpansionCandidates
} from "../../analytics/services/findExpansionCandidates.js";
import { stateCodes, statesByRegion, type Region } from "./usLocations.js";

const { minPassengers, defaultLimit, maxLimit } =
    businessConfig.expansionCandidates;
const regions = Object.keys(statesByRegion) as Region[];

// What the model may send. The same definition is shown to the model and checks its input.
// It is strict, so a misspelled field is an error and not a search in the whole country.
const inputSchema = z.strictObject({
    states: z
        .array(z.enum(stateCodes))
        .min(1)
        .optional()
        .describe("Two-letter state codes. Leave out for the whole country."),
    region: z
        .enum(regions)
        .optional()
        .describe(
            `The only regions with a ready list of states: ${regions.join(", ")}. ` +
                "For any other region, send its states."
        ),
    limit: z
        .int()
        .min(1)
        .max(maxLimit)
        .optional()
        .describe(
            `Number of airports to return. ${defaultLimit} when left out.`
        )
});

export interface ToolResult extends ExpansionCandidates {
    /** The states that were searched, so the answer can show how the question was understood. */
    searchedStates: string[] | "all";
}

export const expansionCandidatesTool = {
    definition: {
        name: "findExpansionCandidates",
        description:
            "Ranks US airports by how much they need expansion, from the strongest candidate. " +
            "Use it for questions about which airports to expand or renovate, in some states, " +
            "in a region or in the whole country. The order follows only the overall score, so the list " +
            "does not show which airport is the most congested or grew the most. " +
            "Returns for each airport its overall score and " +
            "the three scores behind it (seat saturation, operational pressure, passenger growth), " +
            "all from 0 to 100, the percentile of each score among all the ranked US airports, its rank in " +
            "the whole country, its departing passengers in the period, its size group (large, medium, " +
            "small or very small), and its place among the ranked airports in that group. " +
            "sizeGroupLimits holds the smallest share of all the US departing passengers, in percent, in " +
            "each group. An airport under smallFrom is very small. " +
            "rankedAirportCount is the number of ranked airports in the searched places. When it is larger " +
            "than the number of candidates, the list holds only the strongest ones, so say how many of how many. " +
            "Airports without enough data are returned separately, with the reason. " +
            `Airports with fewer than ${minPassengers} departing passengers in the period are left out.`,
        input_schema: z.toJSONSchema(inputSchema) as Anthropic.Tool.InputSchema
    },

    /** Throws a ZodError when the input is not allowed, before anything is calculated. */
    async run(input: unknown): Promise<ToolResult> {
        // Check what the model sent, and take out the three fields.
        const toolInput = inputSchema.parse(input);

        const requestedStates = toolInput.states;
        const region = toolInput.region;
        const limit = toolInput.limit;

        // Collect the requested states and the states of the region into one list.
        const states: string[] = [];
        if (requestedStates) {
            states.push(...requestedStates);
        }
        if (region) {
            states.push(...statesByRegion[region]);
        }

        // An empty list means that no state and no region were requested: search the whole country.
        if (states.length === 0) {
            const result = await findExpansionCandidates({ limit });
            return { searchedStates: "all", ...result };
        }

        const result = await findExpansionCandidates({ states, limit });
        return { searchedStates: states, ...result };
    }
};
