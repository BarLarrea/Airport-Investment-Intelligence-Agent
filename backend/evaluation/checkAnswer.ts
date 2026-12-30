// Checks the parts of an answer that the code can be sure about: the tool that was used,
// the airports or the states it received, and the numbers in the text.
// The quality of the explanation is judged by a person.

import type { UsedTool } from "../src/agent/answerQuestion.js";
import type { ExpectedTool } from "./evaluationQuestions.js";

/** Says OK, or what a person should look at. */
export function checkTools(
    expectedTools: ExpectedTool[],
    usedTools: UsedTool[]
): string {
    const usedList: string[] = [];
    for (const usedTool of usedTools) {
        const places = readPlaces(usedTool.result);
        usedList.push(describeTool(usedTool.name, places));
    }

    const problems: string[] = [];
    const expectedList: string[] = [];
    for (const expectedTool of expectedTools) {
        const description = describeTool(expectedTool.name, expectedTool.places);
        expectedList.push(description);
        if (expectedTool.isOptional) {
            continue;
        }
        if (!usedList.includes(description)) {
            problems.push(`missing ${description}`);
        }
    }
    for (const description of usedList) {
        if (!expectedList.includes(description)) {
            problems.push(`not expected ${description}`);
        }
    }

    if (problems.length === 0) {
        return "OK";
    }
    return `CHECK, ${problems.join(", ")}`;
}

/** The same tool with the same places gives the same text, in any order of the places. */
function describeTool(name: string, places: string[]): string {
    const sortedPlaces = [...places].sort();
    return `${name} (${sortedPlaces.join(" ")})`;
}

/** The states or the airports in the result of a tool. A region is already divided into its states. */
function readPlaces(result: unknown): string[] {
    const { searchedStates, airports } = result as {
        searchedStates?: string[] | "all";
        airports?: { faaCode: string }[];
    };
    if (searchedStates === "all") {
        return ["the whole country"];
    }
    if (searchedStates !== undefined) {
        return [...searchedStates];
    }

    const codes: string[] = [];
    for (const airport of airports ?? []) {
        codes.push(airport.faaCode);
    }
    return codes;
}

/** Numbers in the answer that are not in the results, the questions or the instructions. */
export function findUnknownNumbers(
    answer: string,
    knownText: string
): string[] {
    const knownNumbers = readNumbers(knownText);
    const unknownNumbers: string[] = [];
    for (const number of readNumbers(answer)) {
        if (!knownNumbers.has(number)) {
            unknownNumbers.push(String(number));
        }
    }
    return unknownNumbers;
}

/** Reads 35,825,111 as one number, and 21:00 as the hour 21. */
function readNumbers(text: string): Set<number> {
    const textWithoutMinutes = text.replace(/:\d\d\b/g, "");
    const numbers = new Set<number>();
    for (const [match] of textWithoutMinutes.matchAll(/\d[\d,]*(\.\d+)?/g)) {
        numbers.add(Number(match.replaceAll(",", "")));
    }
    return numbers;
}
