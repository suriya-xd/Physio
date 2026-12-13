import { describe, it, expect } from "vitest";
import { ChatRequestSchema } from "../../src/shared/schemas";

const base = {
  selection: { targetId: "hamstrings", side: "left", bodyType: "male" },
  messages: [{ role: "user", content: "my hamstring hurts" }],
};

describe("ChatRequestSchema", () => {
  it("parses a valid request", () => {
    expect(ChatRequestSchema.safeParse(base).success).toBe(true);
  });
  it("accepts skipQuestions", () => {
    expect(ChatRequestSchema.safeParse({ ...base, skipQuestions: true }).success).toBe(true);
  });
  it("rejects whitespace-only content", () => {
    expect(ChatRequestSchema.safeParse({ ...base, messages: [{ role: "user", content: "   " }] }).success).toBe(false);
  });
  it("rejects 2001-char content", () => {
    const messages = [{ role: "user", content: "a".repeat(2001) }];
    expect(ChatRequestSchema.safeParse({ ...base, messages }).success).toBe(false);
  });
  it("accepts 2000-char content", () => {
    const messages = [{ role: "user", content: "a".repeat(2000) }];
    expect(ChatRequestSchema.safeParse({ ...base, messages }).success).toBe(true);
  });
  it("rejects 41 messages", () => {
    const messages = Array.from({ length: 41 }, (_, i) => ({ role: i % 2 === 0 ? "user" : "assistant", content: "x" }));
    expect(ChatRequestSchema.safeParse({ ...base, messages }).success).toBe(false);
  });
  it("accepts 39 messages ending in user", () => {
    const messages = Array.from({ length: 39 }, (_, i) => ({ role: i % 2 === 0 ? "user" : "assistant", content: "x" }));
    expect(ChatRequestSchema.safeParse({ ...base, messages }).success).toBe(true);
  });
  it("rejects last message from assistant", () => {
    const messages = [
      { role: "user", content: "hi" },
      { role: "assistant", content: "hello" },
    ];
    expect(ChatRequestSchema.safeParse({ ...base, messages }).success).toBe(false);
  });
  it("rejects empty messages", () => {
    expect(ChatRequestSchema.safeParse({ ...base, messages: [] }).success).toBe(false);
  });
  it("rejects targetId knee", () => {
    const selection = { targetId: "knee", side: "left", bodyType: "male" };
    expect(ChatRequestSchema.safeParse({ ...base, selection }).success).toBe(false);
  });
});
