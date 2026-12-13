import { describe, it, expect, vi, afterEach } from "vitest";
import { z } from "zod";
import { createGeminiLlm, DEFAULT_GEMINI_MODEL, LlmOutputError, LlmRefusalError } from "../../src/server/llm/client";
import { createFakeLlm } from "../../src/server/llm/fake";
type GenFn = Parameters<typeof createGeminiLlm>[0] extends infer A ? NonNullable<A>["models"]["generateContent"] : never;

const schema = z.object({ a: z.number() });
const req = { system: "s", messages: [{ role: "user" as const, content: "hi" }], schema };
const stub = (gen: ReturnType<typeof vi.fn>) => ({ models: { generateContent: gen as unknown as GenFn } });

afterEach(() => vi.unstubAllEnvs());

describe("createGeminiLlm", () => {
  it("sends model, JSON schema config and mapped roles; returns parsed output", async () => {
    const gen = vi.fn().mockResolvedValue({ text: '{"a":1}', candidates: [{ finishReason: "STOP" }] });
    const llm = createGeminiLlm(stub(gen), "test-model");
    const out = await llm.structured({
      system: "s",
      messages: [
        { role: "user", content: "hi" },
        { role: "assistant", content: "q" },
        { role: "user", content: "a" },
      ],
      schema,
      temperature: 0.1,
    });
    expect(out).toEqual({ a: 1 });
    const args = gen.mock.calls[0][0];
    expect(args.model).toBe("test-model");
    expect(args.config.responseMimeType).toBe("application/json");
    expect(args.config.responseJsonSchema).toBeDefined();
    expect(args.config.systemInstruction).toBe("s");
    expect(args.config.temperature).toBe(0.1);
    expect(args.config.maxOutputTokens).toBe(2048);
    expect(args.contents.map((c: { role: string }) => c.role)).toEqual(["user", "model", "user"]);
    expect(args.contents[0].parts).toEqual([{ text: "hi" }]);
  });

  it("uses GEMINI_MODEL env, else the default", async () => {
    const gen = vi.fn().mockResolvedValue({ text: '{"a":1}' });
    vi.stubEnv("GEMINI_MODEL", "env-model");
    await createGeminiLlm(stub(gen)).structured(req);
    expect(gen.mock.calls[0][0].model).toBe("env-model");
    vi.stubEnv("GEMINI_MODEL", "");
    delete process.env.GEMINI_MODEL;
    await createGeminiLlm(stub(gen)).structured(req);
    expect(gen.mock.calls[1][0].model).toBe(DEFAULT_GEMINI_MODEL);
  });

  it("throws LlmRefusalError on blockReason or SAFETY finish", async () => {
    const blocked = vi.fn().mockResolvedValue({ promptFeedback: { blockReason: "SAFETY" } });
    await expect(createGeminiLlm(stub(blocked), "m").structured(req)).rejects.toBeInstanceOf(LlmRefusalError);
    for (const finishReason of ["SAFETY", "PROHIBITED_CONTENT"]) {
      const gen = vi.fn().mockResolvedValue({ text: '{"a":1}', candidates: [{ finishReason }] });
      await expect(createGeminiLlm(stub(gen), "m").structured(req)).rejects.toBeInstanceOf(LlmRefusalError);
    }
  });

  it("throws LlmOutputError on invalid JSON, empty text or schema mismatch", async () => {
    for (const text of ["not json", undefined, '{"a":"x"}']) {
      const gen = vi.fn().mockResolvedValue({ text, candidates: [{ finishReason: "STOP" }] });
      await expect(createGeminiLlm(stub(gen), "m").structured(req)).rejects.toBeInstanceOf(LlmOutputError);
    }
  });

  it("propagates SDK errors unchanged", async () => {
    const err = new Error("network");
    const gen = vi.fn().mockRejectedValue(err);
    await expect(createGeminiLlm(stub(gen), "m").structured(req)).rejects.toBe(err);
  });
});

describe("createFakeLlm", () => {
  it("returns queued responses, records calls, throws queued errors", async () => {
    const boom = new Error("boom");
    const llm = createFakeLlm([{ a: 1 }, boom]);
    expect(await llm.structured(req)).toEqual({ a: 1 });
    await expect(llm.structured(req)).rejects.toBe(boom);
    await expect(llm.structured(req)).rejects.toThrow(/empty/i);
    expect(llm.calls).toHaveLength(3);
  });

  it("validates queued responses through the schema", async () => {
    const llm = createFakeLlm([{ a: "x" }]);
    await expect(llm.structured(req)).rejects.toThrow();
  });
});
