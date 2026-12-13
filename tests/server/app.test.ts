import { describe, it, expect, vi, afterEach } from "vitest";
import request from "supertest";
import { createApp } from "../../src/server/app";
import { createFakeLlm } from "../../src/server/llm/fake";
import { LlmOutputError } from "../../src/server/llm/client";

const body = (over: Record<string, unknown> = {}) => ({
  selection: { targetId: "calf", side: "left", bodyType: "male" },
  messages: [{ role: "user", content: "hi" }],
  ...over,
});
const nothing = { slots: [], redFlagIds: [] };

afterEach(() => vi.restoreAllMocks());

describe("HTTP API", () => {
  it("200 question on happy path", async () => {
    const app = createApp(createFakeLlm([nothing, { message: "When did it start, and how bad is it?" }]));
    const res = await request(app).post("/api/chat").send(body());
    expect(res.status).toBe(200);
    expect(res.body.kind).toBe("question");
  });

  it("400 on blank message", async () => {
    const res = await request(createApp(createFakeLlm([]))).post("/api/chat").send(body({ messages: [{ role: "user", content: "   " }] }));
    expect(res.status).toBe(400);
    expect(res.body.error).toBe("invalid_request");
    expect(res.body.details).toBeDefined();
  });

  it("400 when last message is assistant", async () => {
    const res = await request(createApp(createFakeLlm([]))).post("/api/chat").send(body({ messages: [{ role: "assistant", content: "hello" }] }));
    expect(res.status).toBe(400);
  });

  it("400 on unknown targetId", async () => {
    const res = await request(createApp(createFakeLlm([]))).post("/api/chat").send(body({ selection: { targetId: "knee", side: "left", bodyType: "male" } }));
    expect(res.status).toBe(400);
  });

  it("400 on malformed JSON", async () => {
    const res = await request(createApp(createFakeLlm([]))).post("/api/chat").set("Content-Type", "application/json").send("{not json");
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: "invalid_request" });
  });

  it("502 on LLM failure", async () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const res = await request(createApp(createFakeLlm([new LlmOutputError("bad patient health text")]))).post("/api/chat").send(body());
    expect(res.status).toBe(502);
    expect(res.body).toEqual({ error: "ai_unavailable" });
    expect(spy).toHaveBeenCalled();
    for (const arg of spy.mock.calls.flat()) {
      expect(typeof arg).toBe("string");
      expect(arg).not.toContain("patient health text");
    }
    expect(spy.mock.calls.flat().join(" ")).toContain("LlmOutputError");
    spy.mockRestore();
  });

  it("health returns ok", async () => {
    const res = await request(createApp(createFakeLlm([]))).get("/api/health");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });
});
