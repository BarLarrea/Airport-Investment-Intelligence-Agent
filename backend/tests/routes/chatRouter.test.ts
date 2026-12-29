import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, test } from "node:test";
import express from "express";
import { claudeConfig } from "../../src/agent/claudeConfig.js";

describe("POST /api/chat", () => {
    const realFetch = globalThis.fetch;
    const realKey = claudeConfig.apiKey;
    let server: Server;
    let url: string;
    /** What the fake model returns to the next request. */
    let modelReply: () => Response;

    // A small application with only the chat routes. Port 0 lets the computer choose a free port.
    before(async () => {
        // Requests to the model get a prepared reply. Requests to our own server are real.
        claudeConfig.apiKey = "test-key";
        globalThis.fetch = async (input, init) =>
            String(input).startsWith("http://localhost") ? realFetch(input, init) : modelReply();

        // Imported here, because the client of the model reads the key and fetch when it is created.
        const { chatRouter } = await import("../../src/routes/chatRouter.js");
        const app = express();
        app.use(express.json());
        app.use("/api/chat", chatRouter);

        server = app.listen(0);
        await new Promise((resolve) => server.once("listening", resolve));
        const { port } = server.address() as AddressInfo;
        url = `http://localhost:${port}/api/chat`;
    });

    after(() => {
        server.close();
        globalThis.fetch = realFetch;
        claudeConfig.apiKey = realKey;
    });

    function sendJson(body: unknown) {
        return fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });
    }

    test("returns the answer of the agent", async () => {
        modelReply = () =>
            Response.json({
                stop_reason: "end_turn",
                content: [{ type: "text", text: "I rank airports." }]
            });

        const response = await sendJson({ message: "What can you do?" });

        assert.equal(response.status, 200);
        assert.deepEqual(await response.json(), { answer: "I rank airports.", usedTools: [] });
    });

    test("returns a short error, without the details, when the model fails", async (t) => {
        const printedErrors = t.mock.method(console, "error", () => {});
        modelReply = () => Response.json({ error: { message: "secret details" } }, { status: 400 });

        const response = await sendJson({ message: "What can you do?" });

        assert.equal(response.status, 500);
        const { error } = (await response.json()) as { error: string };
        assert.equal(error, "The question could not be answered. Please try again.");
        assert.equal(printedErrors.mock.callCount(), 1);
    });

    const invalidBodies = [{}, { message: "" }, { message: "   " }, { message: 5 }];
    for (const body of invalidBodies) {
        test(`rejects the body ${JSON.stringify(body)}`, async () => {
            const response = await sendJson(body);
            assert.equal(response.status, 400);
            const { error } = (await response.json()) as { error: string };
            assert.match(error, /message/);
        });
    }

    test("rejects a request without a body", async () => {
        const response = await fetch(url, { method: "POST" });
        assert.equal(response.status, 400);
    });
});
