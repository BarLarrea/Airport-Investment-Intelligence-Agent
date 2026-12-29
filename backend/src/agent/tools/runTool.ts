// Runs a tool that the model asked for. A mistake of the model, such as an unknown
// state code, is returned to it as text, so that it can correct itself.

import type Anthropic from "@anthropic-ai/sdk";
import { ZodError, prettifyError } from "zod";
import { airportDetailsTool } from "./airportDetailsTool.js";
import { expansionCandidatesTool } from "./expansionCandidatesTool.js";
import { flightDistancesTool } from "./flightDistancesTool.js";
import { unmetDemandTool } from "./unmetDemandTool.js";

// A new tool is added to this list.
const tools = [
    expansionCandidatesTool,
    airportDetailsTool,
    flightDistancesTool,
    unmetDemandTool
];

/** What the model reads about the tools. */
export const toolDefinitions: Anthropic.Tool[] = tools.map(
    (tool) => tool.definition
);

export type ToolOutcome =
    | { succeeded: true; result: unknown }
    | { succeeded: false; mistake: string };

/** Other errors, such as a problem in the database, are thrown, because the model cannot correct them. */
export async function runTool(
    name: string,
    input: unknown
): Promise<ToolOutcome> {
    const requestedTool = tools.find((tool) => tool.definition.name === name);
    if (requestedTool === undefined) {
        return { succeeded: false, mistake: `There is no tool named ${name}` };
    }

    try {
        const result = await requestedTool.run(input);
        return { succeeded: true, result };
    } catch (err) {
        if (err instanceof ZodError) {
            return { succeeded: false, mistake: prettifyError(err) };
        }
        throw err;
    }
}
