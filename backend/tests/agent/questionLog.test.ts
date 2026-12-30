import assert from "node:assert/strict";
import { beforeEach, describe, test, type Mock } from "node:test";
import {
    logAnswered,
    logFailed,
    logModelReply,
    logToolRun
} from "../../src/agent/questionLog.js";

const conversationId = "3f2a91c0-1111-4222-8333-444455556666";

describe("questionLog", () => {
    let printed: Mock<typeof console.log>;

    // The clock stands still, so every line shows the same 1.50 seconds.
    const startTime = 10_000;
    beforeEach((t) => {
        assert.ok("mock" in t);
        t.mock.timers.enable({ apis: ["Date"], now: startTime + 1500 });
        printed = t.mock.method(console, "log", () => {});
    });

    function readPrintedLines(): unknown[] {
        return printed.mock.calls.map((call) => call.arguments[0]);
    }

    test("shows the step, the time and the tokens of a reply", () => {
        const usage = { input_tokens: 5200, output_tokens: 95 };
        logModelReply(conversationId, 1, "tool_use", usage, startTime);

        assert.deepEqual(readPrintedLines(), [
            "[3f2a91c0] Step 1: tool_use, 1.50 seconds, 5200 input tokens, 95 output tokens"
        ]);
    });

    test("shows the input of a tool, without its result", () => {
        const outcome = { succeeded: true as const, result: { candidates: ["BOS"] } };
        logToolRun(conversationId, "findExpansionCandidates", { states: ["MA"] }, outcome, startTime);

        assert.deepEqual(readPrintedLines(), [
            '[3f2a91c0] Tool findExpansionCandidates {"states":["MA"]}: succeeded, 1.50 seconds'
        ]);
    });

    test("shows the reason for a wrong input in one line", () => {
        const outcome = { succeeded: false as const, mistake: "Invalid option\n  at states[0]" };
        logToolRun(conversationId, "findExpansionCandidates", { states: ["XX"] }, outcome, startTime);

        assert.deepEqual(readPrintedLines(), [
            '[3f2a91c0] Tool findExpansionCandidates {"states":["XX"]}: wrong input, 1.50 seconds. ' +
                "Reason: Invalid option at states[0]"
        ]);
    });

    test("shows how long the whole answer took", () => {
        logAnswered(conversationId, startTime);
        assert.deepEqual(readPrintedLines(), ["[3f2a91c0] Answered in 1.50 seconds"]);
    });

    test("shows the full error of a question that failed", (t) => {
        const printedErrors = t.mock.method(console, "error", () => {});
        const err = new Error("The model stopped");
        logFailed(conversationId, startTime, err);

        assert.deepEqual(printedErrors.mock.calls[0]?.arguments, [
            "[3f2a91c0] Not answered, failed after 1.50 seconds:",
            err
        ]);
    });
});
