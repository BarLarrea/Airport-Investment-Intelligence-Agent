// Keeps the conversations in the memory of the server, so the model understands follow-up questions.
// Every conversation has its own id and its own messages. All of them are lost when the server stops.

import { randomUUID } from "node:crypto";
import type Anthropic from "@anthropic-ai/sdk";
import { agentConfig } from "./agentConfig.js";

interface Conversation {
    /** Everything that was sent to the model and received from it, from first to last. */
    messages: Anthropic.MessageParam[];
    /** Number of questions that were answered. */
    questionCount: number;
}

const conversations = new Map<string, Conversation>();

/** Opens an empty conversation and returns its id. */
export function startConversation(): string {
    // A Map keeps the order of adding, so the first id is the oldest conversation.
    if (conversations.size >= agentConfig.maxConversations) {
        const [oldestId] = conversations.keys();
        conversations.delete(oldestId!);
    }

    const conversationId = randomUUID();
    conversations.set(conversationId, { messages: [], questionCount: 0 });
    return conversationId;
}

export function conversationExists(conversationId: string): boolean {
    return conversations.has(conversationId);
}

/** A full conversation gets no more questions, because every question sends all the messages again. */
export function isConversationFull(conversationId: string): boolean {
    const conversation = findConversation(conversationId);
    return (
        conversation.questionCount >= agentConfig.maxQuestionsPerConversation
    );
}

/** Returns a copy, so an answer that fails in the middle does not change the conversation. */
export function getMessages(conversationId: string): Anthropic.MessageParam[] {
    const conversation = findConversation(conversationId);
    return [...conversation.messages];
}

/** Replaces the messages with the longer list, after a question was answered. */
export function saveAnsweredQuestion(
    conversationId: string,
    messages: Anthropic.MessageParam[]
): void {
    const conversation = conversations.get(conversationId);
    // The conversation was removed while the model was answering.
    if (conversation === undefined) {
        return;
    }
    conversation.messages = messages;
    conversation.questionCount += 1;
}

function findConversation(conversationId: string): Conversation {
    const conversation = conversations.get(conversationId);
    if (conversation === undefined) {
        throw new Error(`There is no conversation ${conversationId}`);
    }
    return conversation;
}
