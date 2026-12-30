// The command `npm run evaluate`: asks the questions with the model that is chosen in CLAUDE_MODEL,
// and writes the answers to a report. Every run sends real questions, so it costs money.
// `npm run evaluate -- --final` adds the questions that were not used to improve the instructions.

import { claudeConfig } from "../src/agent/claudeConfig.js";
import { startConversation } from "../src/agent/conversationStore.js";
import { systemPrompt } from "../src/agent/systemPrompt.js";
import { connectToDatabase } from "../src/database/connection.js";
import { askQuestion } from "./askQuestion.js";
import { checkTools, findUnknownNumbers } from "./checkAnswer.js";
import { evaluationConfig } from "./evaluationConfig.js";
import {
    finalConversations,
    mainConversations,
    type EvaluationConversation
} from "./evaluationQuestions.js";
import {
    addAnswerToReport,
    addTotalToReport,
    createReport
} from "./writeReport.js";

const conversations = [...mainConversations];
if (process.argv.includes("--final")) {
    conversations.push(...finalConversations);
}

let totalInputTokens = 0;
let totalOutputTokens = 0;

// The database is opened for reading only, so the evaluation cannot change the scores.
await connectToDatabase();
const reportFile = await createReport(claudeConfig.model);

for (let run = 1; run <= evaluationConfig.runsPerQuestion; run++) {
    for (const conversation of conversations) {
        await evaluateConversation(conversation, run);
    }
}

await addTotalToReport(reportFile, totalInputTokens, totalOutputTokens);
console.log(`\nThe answers are in ${reportFile}`);

/** Asks the questions of one conversation in order, checks each answer and adds it to the report. */
async function evaluateConversation(
    conversation: EvaluationConversation,
    run: number
): Promise<void> {
    const conversationId = startConversation();
    // The numbers that an answer may use. A follow-up may also use those of the earlier questions.
    let knownText = systemPrompt;

    for (const question of conversation) {
        console.log(`\nRun ${run}: ${question.text}`);
        const asked = await askQuestion(question.text, conversationId);
        totalInputTokens += asked.inputTokens;
        totalOutputTokens += asked.outputTokens;

        const toolResults = JSON.stringify(asked.usedTools, null, 1);
        knownText += `\n${question.text}\n${toolResults}`;

        const toolCheck = checkTools(question.expectedTools, asked.usedTools);
        const unknownNumbers = findUnknownNumbers(
            asked.answer ?? "",
            knownText
        );
        await addAnswerToReport(
            reportFile,
            run,
            question,
            asked,
            toolCheck,
            unknownNumbers
        );

        // A follow-up has no meaning without the answer before it.
        if (asked.answer === undefined) {
            return;
        }
    }
}
