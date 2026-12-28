import assert from "node:assert/strict";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, describe, test } from "node:test";
import express from "express";
import { chatRouter } from "../../src/routes/chatRouter.js";

describe("POST /api/chat", () => {
    let server: Server;
    let url: string;

    // A small application with only the chat routes. Port 0 lets the computer choose a free port.
    before(async () => {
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
    });

    function sendJson(body: unknown) {
        return fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        });
    }

    test("returns an answer to a message", async () => {
        const response = await sendJson({ message: "Which airports are congested?" });
        assert.equal(response.status, 200);
        const body = (await response.json()) as { answer: string };
        assert.equal(typeof body.answer, "string");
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
