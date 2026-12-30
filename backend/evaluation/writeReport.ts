// Writes the report that a person reads and marks: every answer, what we expected,
// what the code found, and a short checklist.

import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import type { AskedQuestion } from "./askQuestion.js";
import { evaluationConfig } from "./evaluationConfig.js";
import type { EvaluationQuestion } from "./evaluationQuestions.js";

// A mistake in the first line is a serious one.
const readingChecklist = [
    "Serious: [ ] correct conclusion  [ ] every claim follows from the results  [ ] honest limits",
    "Minor: [ ] follows the other instructions  [ ] short, clear and natural"
].join("\n\n");

/** Creates the file and returns its path. A new run does not replace the report of an earlier one. */
export async function createReport(model: string): Promise<string> {
    const time = new Date().toISOString().slice(0, 19).replaceAll(":", "-");
    const reportFile = path.join(
        evaluationConfig.reportFolder,
        `${model}_${time}.md`
    );

    await mkdir(evaluationConfig.reportFolder, { recursive: true });
    await appendFile(reportFile, `# Evaluation of ${model}\n`);
    return reportFile;
}

/** Called after every question, so a run that stops in the middle keeps the answers it paid for. */
export async function addAnswerToReport(
    reportFile: string,
    run: number,
    question: EvaluationQuestion,
    asked: AskedQuestion,
    toolCheck: string,
    unknownNumbers: string[]
): Promise<void> {
    const lines = [`\n---\n\n## Run ${run}: ${question.text}`];
    lines.push(`**Expected:** ${question.expectedAnswer}`);

    if (asked.answer === undefined) {
        lines.push(`**Not answered:** ${asked.failure}`);
    } else {
        const wrongInputs =
            asked.requestedTools.length - asked.usedTools.length;
        lines.push(`**Tool check:** ${toolCheck}`);
        lines.push(`**Wrong inputs:** ${wrongInputs}`);
        lines.push(`**Numbers to check:** ${listOrNone(unknownNumbers)}`);
        lines.push(`**Answer:**\n\n${asked.answer}`);
        lines.push(readingChecklist);
    }

    const tokens = describeTokens(asked.inputTokens, asked.outputTokens);
    lines.push(`**Requested tools:** ${listOrNone(asked.requestedTools)}`);
    lines.push(`**Cost:** ${asked.requests} requests, ${asked.seconds} seconds, ${tokens}`);
    await appendFile(reportFile, `${lines.join("\n\n")}\n`);
}

export async function addTotalToReport(
    reportFile: string,
    inputTokens: number,
    outputTokens: number
): Promise<void> {
    const tokens = describeTokens(inputTokens, outputTokens);
    await appendFile(reportFile, `\n---\n\n**Total:** ${tokens}\n`);
}

function describeTokens(inputTokens: number, outputTokens: number): string {
    return `${inputTokens} input tokens, ${outputTokens} output tokens`;
}

function listOrNone(items: string[]): string {
    if (items.length === 0) {
        return "none";
    }
    return items.join(", ");
}
