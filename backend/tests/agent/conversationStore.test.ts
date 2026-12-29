import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { agentConfig } from "../../src/agent/agentConfig.js";
import {
    conversationExists,
    getMessages,
    isConversationFull,
    saveAnsweredQuestion,
    startConversation
} from "../../src/agent/conversationStore.js";

describe("conversationStore", () => {
    test("keeps every conversation separate", () => {
        const first = startConversation();
        const second = startConversation();
        saveAnsweredQuestion(first, [{ role: "user", content: "Maine?" }]);

        assert.deepEqual(getMessages(first), [{ role: "user", content: "Maine?" }]);
        assert.deepEqual(getMessages(second), []);
    });

    test("does not change the conversation when the returned list changes", () => {
        const conversationId = startConversation();
        getMessages(conversationId).push({ role: "user", content: "Maine?" });
        assert.deepEqual(getMessages(conversationId), []);
    });

    test("is full after the largest number of questions", () => {
        const conversationId = startConversation();
        for (let count = 1; count < agentConfig.maxQuestionsPerConversation; count++) {
            saveAnsweredQuestion(conversationId, []);
        }
        assert.equal(isConversationFull(conversationId), false);

        saveAnsweredQuestion(conversationId, []);
        assert.equal(isConversationFull(conversationId), true);
    });

    test("removes the oldest conversation when there are too many", () => {
        const oldest = startConversation();
        const next = startConversation();
        for (let count = 1; count < agentConfig.maxConversations; count++) {
            startConversation();
        }
        assert.equal(conversationExists(oldest), false);
        assert.equal(conversationExists(next), true);
    });
});
