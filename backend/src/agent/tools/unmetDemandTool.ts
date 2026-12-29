// Lets the model ask for the signs of demand that an airport did not meet.
// It describes the operation to the model, checks what the model sent, and calls the service.

import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { businessConfig } from "../../config/businessConfig.js";
import { findUnmetDemand, type UnmetDemandResult } from "../../analytics/services/findUnmetDemand.js";

const { maxAirports, nearlyFullFrom } = businessConfig.unmetDemand;

// What the model may send. The same definition is shown to the model and checks its input.
const inputSchema = z.strictObject({
    airports: z
        .array(z.string().regex(/^[A-Z0-9]{3,4}$/))
        .min(1)
        .max(maxAirports)
        .describe('FAA airport codes in capital letters, such as ["SFO"].')
});

export const unmetDemandTool = {
    definition: {
        name: "findUnmetDemand",
        description:
            "Returns the signs of demand for flights that specific US airports did not meet, and " +
            "what can explain it. Use it for questions about unmet, unserved or hidden demand. " +
            "Returns for each airport: " +
            "cancellations (percent of the planned arrivals, and the part that was caused by the " +
            "aviation system: air traffic control, heavy traffic or weather that is not extreme), " +
            "operational pressure (flights that happened, but lost time), " +
            "nearly full flights (percent of the departing flights that were on a route whose " +
            `average occupancy in that month was at least ${nearlyFullFrom}%), ` +
            "and runway closures, also planned ones, with the NAS delay on the closure days and on the other days. " +
            "The averages of the whole country, and percentiles among the ranked US airports, are returned for comparison, with conclusions that are already decided. " +
            "Codes without scheduled passenger flights are returned separately.",
        input_schema: z.toJSONSchema(inputSchema) as Anthropic.Tool.InputSchema
    },

    /** Throws a ZodError when the input is not allowed, before anything is calculated. */
    async run(input: unknown): Promise<UnmetDemandResult> {
        const toolInput = inputSchema.parse(input);
        return findUnmetDemand(toolInput.airports);
    }
};
