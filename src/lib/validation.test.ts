import { describe, expect, it } from "vitest";
import {
  agentRequestSchema,
  chatRequestSchema,
  conversationSaveSchema,
  codingAssistantRequestSchema,
  textToImageRequestSchema,
} from "./validation";

describe("chat validation", () => {
  it("accepts a valid Bengali chat request", () => {
    expect(chatRequestSchema.safeParse({
      messages: [{ role: "user", content: "হ্যালো" }],
      provider: "gemini",
      mode: "assistant",
    }).success).toBe(true);
  });

  it("rejects empty messages", () => {
    expect(chatRequestSchema.safeParse({ messages: [{ role: "user", content: "" }] }).success).toBe(false);
  });

  it("accepts a bounded conversation record", () => {
    expect(conversationSaveSchema.safeParse({
      title: "বাংলা chat",
      messages: [{ role: "user", content: "হ্যালো", model: "gemini-3.8-flash" }],
    }).success).toBe(true);
  });

  it("rejects oversized conversation payloads", () => {
    expect(conversationSaveSchema.safeParse({
      title: "Chat",
      messages: Array.from({ length: 101 }, () => ({ role: "user", content: "message" })),
    }).success).toBe(false);
  });

  it("defaults the agent to no approved tools and validates explicit approvals", () => {
    expect(agentRequestSchema.parse({ objective: "Summarize this text" }).approvedTools).toEqual([]);
    expect(agentRequestSchema.safeParse({
      objective: "Find current weather",
      approvedTools: ["web_search"],
      language: "bn",
    }).success).toBe(true);
    expect(agentRequestSchema.safeParse({
      objective: "Find current weather",
      approvedTools: ["execute_code"],
    }).success).toBe(false);
  });

  it("bounds image prompts and accepts trimmed text", () => {
    expect(textToImageRequestSchema.parse({ prompt: "  mountain lake  " })).toEqual({ prompt: "mountain lake" });
    expect(textToImageRequestSchema.safeParse({ prompt: " " }).success).toBe(false);
    expect(textToImageRequestSchema.safeParse({ prompt: "x".repeat(2049) }).success).toBe(false);
  });

  it("requires a bounded coding conversation ending with a user message", () => {
    expect(codingAssistantRequestSchema.safeParse({
      messages: [
        { role: "user", content: "Write a TypeScript helper." },
        { role: "assistant", content: "What should it do?" },
        { role: "user", content: "Parse a date safely." },
      ],
    }).success).toBe(true);
    expect(codingAssistantRequestSchema.safeParse({
      messages: [{ role: "assistant", content: "Only an assistant message." }],
    }).success).toBe(false);
    expect(codingAssistantRequestSchema.safeParse({
      messages: [{ role: "user", content: "x".repeat(12001) }],
    }).success).toBe(false);
  });
});
