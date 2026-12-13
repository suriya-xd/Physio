import { describe, it, expect } from "vitest";
import { createFakeLlm } from "../../src/server/llm/fake";
import { LlmRefusalError } from "../../src/server/llm/client";
import { runTurn, REFERRAL_MESSAGE, DEFAULT_STOP_IF, DEFAULT_PLAN_SUMMARY } from "../../src/server/engine";
import { getSlotsForTarget, getExercisesForTarget, getRedFlagsForTarget } from "../../src/server/knowledge/repository";
import type { ChatMessage, ChatRequest } from "../../src/shared/types";
import type { TargetId } from "../../src/shared/targets";

function req(target: TargetId, userTexts: string[], extra: Partial<ChatRequest> = {}): ChatRequest {
  const messages: ChatMessage[] = [];
  userTexts.forEach((content, i) => {
    if (i > 0) messages.push({ role: "assistant", content: "Tell me more." });
    messages.push({ role: "user", content });
  });
  return { selection: { targetId: target, side: "left", bodyType: "male" }, messages, ...extra };
}

function validPlanFor(target: TargetId, stopIf: string[] = ["sharp pain"]) {
  const [a, b] = getExercisesForTarget(target).map((e) => e.id);
  const ex = (exerciseId: string) => ({ exerciseId, sets: 2, reps: 10, holdSeconds: null, frequency: "daily", rationale: "r" });
  return { summary: "Your plan", exercises: [ex(a), ex(b)], cautions: [], stopIf };
}
const nothing = { slots: [], redFlagIds: [] };

describe("runTurn", () => {
  it("vague message asks highest-priority slots", async () => {
    const llm = createFakeLlm([nothing, { message: "When did it start, and how bad is it?" }]);
    expect(await runTurn(llm, req("calf", ["hi"]))).toMatchObject({ kind: "question", askedSlotIds: ["onset_duration", "severity"] });
  });

  it("goes straight to plan when first message fills all required slots", async () => {
    const all = getSlotsForTarget("hamstrings").filter((s) => s.required).map((s) => ({ id: s.id, value: "x" }));
    const llm = createFakeLlm([{ slots: all, redFlagIds: [] }, validPlanFor("hamstrings")]);
    const res = await runTurn(llm, req("hamstrings", ["detailed story"]));
    expect(res.kind).toBe("plan");
    expect(res.message).toBe("Your plan");
  });

  it("keyword red flag short-circuits without calling the LLM", async () => {
    const res = await runTurn(createFakeLlm([]), req("erector_spinae", ["back pain and I can't control my bladder"]));
    expect(res).toEqual({ kind: "referral", message: REFERRAL_MESSAGE, redFlags: expect.any(Array) });
    if (res.kind === "referral") {
      expect(res.redFlags.length).toBeGreaterThan(0);
      expect(new Set(res.redFlags).size).toBe(res.redFlags.length);
    }
  });

  it("red flag in a later turn overrides plan", async () => {
    const r = req("biceps_brachii", ["sore", "2 days", "mild", "now there's a bulge"]);
    expect(r.messages.filter((m) => m.role === "assistant")).toHaveLength(3);
    const res = await runTurn(createFakeLlm([]), r);
    expect(res.kind).toBe("referral");
  });

  it("LLM-detected red flag → referral with labels", async () => {
    const flag = getRedFlagsForTarget("hamstrings")[0];
    const llm = createFakeLlm([{ slots: [], redFlagIds: [flag.id] }]);
    expect(await runTurn(llm, req("hamstrings", ["hello"]))).toEqual({ kind: "referral", message: REFERRAL_MESSAGE, redFlags: [flag.label] });
  });

  it("plans after 3 question rounds even if slots missing", async () => {
    const llm = createFakeLlm([nothing, validPlanFor("hamstrings")]);
    expect((await runTurn(llm, req("hamstrings", ["a", "b", "c", "d"]))).kind).toBe("plan");
  });

  it("skipQuestions plans immediately", async () => {
    const llm = createFakeLlm([nothing, validPlanFor("hamstrings")]);
    expect((await runTurn(llm, req("hamstrings", ["hi"], { skipQuestions: true }))).kind).toBe("plan");
  });

  it("refusal becomes referral", async () => {
    const res = await runTurn(createFakeLlm([new LlmRefusalError("x")]), req("hamstrings", ["hi"]));
    expect(res).toEqual({ kind: "referral", message: REFERRAL_MESSAGE, redFlags: [] });
  });

  it("other errors propagate unchanged", async () => {
    const err = new Error("network down");
    await expect(runTurn(createFakeLlm([err]), req("hamstrings", ["hi"]))).rejects.toBe(err);
  });

  it("blank phrased question falls back to slot hints", async () => {
    const llm = createFakeLlm([nothing, { message: "   " }]);
    const res = await runTurn(llm, req("calf", ["hi"]));
    if (res.kind !== "question") throw new Error("expected question");
    const expected = res.askedSlotIds.map((id) => getSlotsForTarget("calf").find((s) => s.id === id)!.question).join("\n");
    expect(res.message).toBe(expected);
    expect(res.message.trim()).not.toBe("");
  });

  it("empty stopIf is filled with defaults", async () => {
    const llm = createFakeLlm([nothing, validPlanFor("hamstrings", [])]);
    const res = await runTurn(llm, req("hamstrings", ["hi"], { skipQuestions: true }));
    if (res.kind !== "plan") throw new Error("expected plan");
    expect(res.plan.stopIf).toEqual(DEFAULT_STOP_IF);
    expect(DEFAULT_STOP_IF[0]).toBe("Pain becomes sharp or rises noticeably above your usual level during or after an exercise");
  });

  it("blank plan summary falls back to the default summary", async () => {
    const all = getSlotsForTarget("hamstrings").filter((s) => s.required).map((s) => ({ id: s.id, value: "x" }));
    const plan = { ...validPlanFor("hamstrings"), summary: "   " };
    const res = await runTurn(createFakeLlm([{ slots: all, redFlagIds: [] }, plan]), req("hamstrings", ["story"]));
    expect(res.kind).toBe("plan");
    expect(res.message).toBe(DEFAULT_PLAN_SUMMARY);
    expect(DEFAULT_PLAN_SUMMARY).toBe("Here are some gentle exercises to start with for this muscle.");
  });

  it("caps plan and question messages at MAX_MESSAGE_CHARS", async () => {
    const all = getSlotsForTarget("hamstrings").filter((s) => s.required).map((s) => ({ id: s.id, value: "x" }));
    const plan = { ...validPlanFor("hamstrings"), summary: "a".repeat(5000) };
    const p = await runTurn(createFakeLlm([{ slots: all, redFlagIds: [] }, plan]), req("hamstrings", ["story"]));
    expect(p.message).toHaveLength(2000);
    expect(p.message.endsWith("…")).toBe(true);
    const q = await runTurn(createFakeLlm([nothing, { message: "b".repeat(5000) }]), req("calf", ["hi"]));
    expect(q.kind).toBe("question");
    expect(q.message).toHaveLength(2000);
    expect(q.message.endsWith("…")).toBe(true);
  });
});
