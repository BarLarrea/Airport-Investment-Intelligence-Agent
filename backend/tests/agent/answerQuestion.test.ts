import assert from "node:assert/strict";
import { before, describe, test } from "node:test";
import type Anthropic from "@anthropic-ai/sdk";
import { DuckDBInstance } from "@duckdb/node-api";
import { agentConfig } from "../../src/agent/agentConfig.js";
import { answerQuestion } from "../../src/agent/answerQuestion.js";
import type { AgentRequest } from "../../src/agent/anthropicClient.js";
import { getMessages, startConversation } from "../../src/agent/conversationStore.js";
import { setConnection } from "../../src/database/connection.js";
import { createEmptyTables } from "../createEmptyTables.js";
import { saveMetricsOfSmallAirport } from "../saveMetricsOfSmallAirport.js";

/** The parts of a reply that the agent reads. */
interface FakeReply {
    stop_reason: Anthropic.StopReason;
    content: object[];
}

/** A model that gives the prepared replies in order, and keeps the conversation it received each time. */
function createFakeModel(replies: FakeReply[]) {
    const receivedMessages: Anthropic.MessageParam[][] = [];
    const sendToModel = async (agentRequest: AgentRequest) => {
        // A copy, because the agent keeps adding messages to the same list.
        receivedMessages.push(structuredClone(agentRequest.messages));
        const reply = replies.shift();
        assert.ok(reply, "The agent sent more requests than expected");
        // The agent writes the number of tokens to the log.
        const usage = { input_tokens: 100, output_tokens: 10 };
        return { ...reply, usage } as Anthropic.Message;
    };
    return { sendToModel, receivedMessages };
}

function textReply(text: string): FakeReply {
    return { stop_reason: "end_turn", content: [{ type: "text", text }] };
}

function toolRequest(id: string, input: unknown, name = "findExpansionCandidates") {
    return { type: "tool_use", id, name, input };
}

describe("answerQuestion", () => {
    // The tables hold one small airport, because these tests check the conversation and not the ranking.
    before(async () => {
        const database = await DuckDBInstance.create(":memory:");
        const connection = await database.connect();
        await createEmptyTables(connection);
        setConnection(connection);
        await saveMetricsOfSmallAirport(connection);
    });

    test("returns an answer that needs no tool", async () => {
        const model = createFakeModel([textReply("I rank airports.")]);

        const result = await answerQuestion("What can you do?", startConversation(), model.sendToModel);

        assert.deepEqual(result, { answer: "I rank airports.", usedTools: [] });
        assert.deepEqual(model.receivedMessages, [
            [{ role: "user", content: "What can you do?" }]
        ]);
    });

    test("runs the requested tool and sends its result back to the model", async () => {
        const thinking = { type: "thinking", thinking: "", signature: "abc" };
        const toolReply: FakeReply = {
            stop_reason: "tool_use",
            content: [thinking, toolRequest("request-1", { states: ["MA"] })]
        };
        const model = createFakeModel([toolReply, textReply("No airports were found.")]);

        const result = await answerQuestion("Massachusetts?", startConversation(), model.sendToModel);

        const expectedResult = {
            searchedStates: ["MA"],
            period: { from: "2025-10", to: "2026-09" },
            sizeGroupLimits: { largeFrom: 1, mediumFrom: 0.25, smallFrom: 0.05 },
            candidates: [],
            rankedAirportCount: 0,
            unrankedAirports: []
        };
        assert.equal(result.answer, "No airports were found.");
        assert.deepEqual(result.usedTools, [
            { name: "findExpansionCandidates", result: expectedResult }
        ]);
        // The reply of the model goes back unchanged, together with its thinking.
        assert.deepEqual(model.receivedMessages[1], [
            { role: "user", content: "Massachusetts?" },
            { role: "assistant", content: toolReply.content },
            {
                role: "user",
                content: [
                    {
                        type: "tool_result",
                        tool_use_id: "request-1",
                        content: JSON.stringify(expectedResult),
                        is_error: false
                    }
                ]
            }
        ]);
    });

    const mistakes = [
        { request: toolRequest("bad", { states: ["XX"] }), explanation: /Invalid option/ },
        { request: toolRequest("bad", {}, "getWeather"), explanation: /no tool named getWeather/ }
    ];
    for (const { request, explanation } of mistakes) {
        test(`tells the model about its mistake: ${explanation.source}`, async () => {
            const model = createFakeModel([
                { stop_reason: "tool_use", content: [request] },
                textReply("Sorry.")
            ]);

            const result = await answerQuestion("Question", startConversation(), model.sendToModel);

            assert.deepEqual(result.usedTools, []);
            const lastMessage = model.receivedMessages[1]?.at(-1);
            const [toolResult] = lastMessage?.content as Anthropic.ToolResultBlockParam[];
            assert.equal(toolResult?.is_error, true);
            assert.match(String(toolResult?.content), explanation);
        });
    }

    test("returns the results of two tools in one message", async () => {
        const model = createFakeModel([
            {
                stop_reason: "tool_use",
                content: [
                    toolRequest("request-1", { states: ["MA"] }),
                    toolRequest("request-2", { states: ["CA"] })
                ]
            },
            textReply("Done.")
        ]);

        const result = await answerQuestion("Compare.", startConversation(), model.sendToModel);

        assert.equal(result.usedTools.length, 2);
        const lastMessage = model.receivedMessages[1]?.at(-1);
        const toolResults = lastMessage?.content as Anthropic.ToolResultBlockParam[];
        assert.deepEqual(
            toolResults.map((toolResult) => toolResult.tool_use_id),
            ["request-1", "request-2"]
        );
    });

    test("stops a model that never answers", async () => {
        const endlessReplies = Array.from({ length: agentConfig.maxSteps }, () => ({
            stop_reason: "tool_use" as const,
            content: [toolRequest("again", {})]
        }));
        const model = createFakeModel(endlessReplies);

        await assert.rejects(
            answerQuestion("Question", startConversation(), model.sendToModel),
            /did not answer within 5 steps/
        );
    });

    test("sends the earlier messages, with the tool results, before a follow-up question", async () => {
        const toolReply: FakeReply = {
            stop_reason: "tool_use",
            content: [toolRequest("request-1", { states: ["MA"] })]
        };
        const firstAnswer = textReply("Boston.");
        const model = createFakeModel([toolReply, firstAnswer, textReply("It fell.")]);
        const conversationId = startConversation();

        await answerQuestion("Massachusetts?", conversationId, model.sendToModel);
        const followUp = await answerQuestion("Did it grow?", conversationId, model.sendToModel);

        const [question, request, toolResult, answer, nextQuestion] = model.receivedMessages[2]!;
        assert.equal(model.receivedMessages[2]?.length, 5);
        assert.deepEqual(question, { role: "user", content: "Massachusetts?" });
        assert.deepEqual(request, { role: "assistant", content: toolReply.content });
        assert.equal(toolResult?.role, "user");
        assert.deepEqual(answer, { role: "assistant", content: firstAnswer.content });
        assert.deepEqual(nextQuestion, { role: "user", content: "Did it grow?" });
        // Only the tools of this question, and not of the earlier one.
        assert.deepEqual(followUp.usedTools, []);
    });

    test("does not save a question that was not answered", async () => {
        const model = createFakeModel([{ stop_reason: "max_tokens", content: [] }]);
        const conversationId = startConversation();

        await assert.rejects(answerQuestion("Question", conversationId, model.sendToModel));
        assert.deepEqual(getMessages(conversationId), []);
    });

    test("fails when the reply was cut off", async () => {
        const model = createFakeModel([
            { stop_reason: "max_tokens", content: [{ type: "text", text: "The best air" }] }
        ]);

        await assert.rejects(
            answerQuestion("Question", startConversation(), model.sendToModel),
            /stopped without an answer: max_tokens/
        );
    });
});
