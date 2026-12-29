import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import { claudeConfig } from "../../src/agent/claudeConfig.js";

describe("sendToClaude", () => {
    const realFetch = globalThis.fetch;
    const realKey = claudeConfig.apiKey;
    const sentBodies: Record<string, unknown>[] = [];
    const sentKeys: (string | null)[] = [];

    // Replaces the network with a fixed reply, so the test needs no key and costs nothing.
    before(() => {
        claudeConfig.apiKey = "test-key";
        globalThis.fetch = async (_url, init) => {
            sentBodies.push(JSON.parse(String(init?.body)));
            sentKeys.push(new Headers(init?.headers).get("authorization"));
            return Response.json({
                type: "message",
                role: "assistant",
                stop_reason: "end_turn",
                content: [{ type: "text", text: "Hello" }]
            });
        };
    });

    after(() => {
        globalThis.fetch = realFetch;
        claudeConfig.apiKey = realKey;
    });

    test("sends the request with the key and the chosen model, and returns the reply", async () => {
        // Imported here, because the client reads the key and fetch when it is created.
        const { sendToClaude } = await import(
            "../../src/agent/anthropicClient.js"
        );
        const messages = [{ role: "user" as const, content: "Hi" }];
        const tools = [
            {
                name: "listAirports",
                description: "Lists airports.",
                input_schema: { type: "object" as const }
            }
        ];

        const reply = await sendToClaude({
            systemPrompt: "Be brief.",
            messages,
            tools,
            timeLimit: AbortSignal.timeout(5000)
        });

        assert.deepEqual(sentBodies, [
            {
                model: claudeConfig.model,
                max_tokens: claudeConfig.maxOutputTokens,
                system: "Be brief.",
                messages,
                tools
            }
        ]);
        assert.deepEqual(sentKeys, ["Bearer test-key"]);
        assert.deepEqual(reply.content, [{ type: "text", text: "Hello" }]);
    });
});
