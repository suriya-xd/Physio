import { describe, it, expect } from "vitest";
import { createFakeLlm } from "../../src/server/llm/fake";
import { extractContext } from "../../src/server/ai/extract";
import { phraseQuestions } from "../../src/server/ai/ask";
import { generatePlan } from "../../src/server/ai/plan";
import { getSlotsForTarget, getExercisesForTarget } from "../../src/server/knowledge/repository";

const sel = { targetId: "hamstrings", side: "left", bodyType: "female" } as const;
const plannedEx = (id: string, extra: object = {}) => ({
  exerciseId: id, sets: 3, reps: null, holdSeconds: 10, frequency: "daily", rationale: "r", ...extra,
});
const planOf = (exercises: unknown[]) => ({ summary: "s", cautions: [], stopIf: ["sharp pain"], exercises });

describe("extractContext", () => {
  it("keeps only known slot and red-flag ids", async () => {
    const llm = createFakeLlm([{ slots: [{ id: "severity", value: "6/10" }, { id: "made_up", value: "x" }], redFlagIds: ["bogus"] }]);
    expect(await extractContext(llm, sel, [{ role: "user", content: "6/10" }])).toEqual({ filled: { severity: "6/10" }, redFlagIds: [] });
    expect(llm.calls[0].system).toContain("Left hamstrings");
    expect(llm.calls[0].system).toContain("sprint_kick_onset");
    expect(llm.calls[0].temperature).toBe(0.1);
  });
  it("drops blank values and dedupes red flags", async () => {
    const flag = (await import("../../src/server/knowledge/repository")).getRedFlagsForTarget("hamstrings")[0].id;
    const llm = createFakeLlm([{ slots: [{ id: "severity", value: "   " }, { id: "onset_duration", value: " 2 days " }], redFlagIds: [flag, flag] }]);
    const r = await extractContext(llm, sel, []);
    expect(r.filled).toEqual({ onset_duration: "2 days" });
    expect(r.redFlagIds).toEqual([flag]);
    expect(llm.calls[0].messages.length).toBeGreaterThan(0);
  });
  it("caps stored slot values at 300 chars", async () => {
    const llm = createFakeLlm([{ slots: [{ id: "severity", value: "x".repeat(1000) }], redFlagIds: [] }]);
    const r = await extractContext(llm, sel, []);
    expect(r.filled.severity).toHaveLength(300);
  });
});

describe("phraseQuestions", () => {
  it("prompt includes only the requested slots", async () => {
    const llm = createFakeLlm([{ message: "Does sitting hurt?" }]);
    const slots = getSlotsForTarget("hamstrings").filter((s) => s.id === "sitting_pain");
    expect(await phraseQuestions(llm, sel, slots, [])).toBe("Does sitting hurt?");
    expect(llm.calls[0].system).toContain("sitting_pain");
    expect(llm.calls[0].system).not.toContain("sprint_kick_onset");
    expect(llm.calls[0].messages.length).toBeGreaterThan(0);
  });
});

describe("generatePlan", () => {
  it("drops unknown exercise ids and fills name/instructions from repository", async () => {
    const llm = createFakeLlm([planOf([
      plannedEx("hamstring-isometric-heel-dig"),
      plannedEx("standing-hamstring-stretch", { sets: 2, holdSeconds: 30 }),
      plannedEx("backflip", { sets: 1, reps: 1, holdSeconds: null }),
    ])]);
    const plan = await generatePlan(llm, sel, {}, []);
    expect(plan.exercises.map((e) => e.exerciseId)).toEqual(["hamstring-isometric-heel-dig", "standing-hamstring-stretch"]);
    expect(plan.exercises[0].instructions.length).toBeGreaterThan(1);
    expect(plan.exercises[0].name).toBe(getExercisesForTarget("hamstrings").find((e) => e.id === "hamstring-isometric-heel-dig")!.name);
  });
  it("pads to 2 exercises when the model returns too few valid ones", async () => {
    const llm = createFakeLlm([planOf([plannedEx("backflip")])]);
    const plan = await generatePlan(llm, sel, {}, []);
    const ids = getExercisesForTarget("hamstrings");
    expect(plan.exercises).toHaveLength(2);
    for (const e of plan.exercises) {
      const def = ids.find((x) => x.id === e.exerciseId)!;
      expect(def).toBeDefined();
      expect(def.stage).not.toBe("later");
    }
  });
  it("dedupes, truncates to 5, and clamps dosage", async () => {
    const all = getExercisesForTarget("hamstrings").map((e) => e.id);
    const llm = createFakeLlm([planOf([
      plannedEx(all[0], { sets: 99, holdSeconds: null, reps: 500 }),
      plannedEx(all[0]),
      ...all.slice(1).map((id) => plannedEx(id)),
    ])]);
    const plan = await generatePlan(llm, sel, {}, []);
    expect(plan.exercises.length).toBeLessThanOrEqual(5);
    expect(new Set(plan.exercises.map((e) => e.exerciseId)).size).toBe(plan.exercises.length);
    expect(plan.exercises[0].sets).toBe(5);
    expect(plan.exercises[0].reps).toBeLessThanOrEqual(100);
  });
  it("falls back to defaults when reps and hold are both null", async () => {
    const def = getExercisesForTarget("hamstrings")[0];
    const llm = createFakeLlm([planOf([plannedEx(def.id, { reps: null, holdSeconds: null })])]);
    const plan = await generatePlan(llm, sel, {}, []);
    const e = plan.exercises.find((x) => x.exerciseId === def.id)!;
    expect(e.reps).toBe(def.defaultReps);
    expect(e.holdSeconds).toBe(def.defaultHoldSeconds);
  });
  it("plan prompt includes stage and avoidIf info", async () => {
    const llm = createFakeLlm([planOf([])]);
    await generatePlan(llm, sel, { severity: "8/10" }, []);
    const ex = getExercisesForTarget("hamstrings").find((e) => e.avoidIf.length > 0)!;
    expect(llm.calls[0].system).toContain("early");
    expect(llm.calls[0].system).toContain(ex.avoidIf[0]);
    expect(llm.calls[0].system).toContain("severity");
  });

  it("plan prompt delimits patient data as untrusted and forbids unlisted exercises", async () => {
    const llm = createFakeLlm([planOf([])]);
    await generatePlan(llm, sel, { severity: "8/10" }, []);
    const sys = llm.calls[0].system;
    expect(sys).toMatch(/untrusted/i);
    expect(sys).toContain("BEGIN PATIENT-REPORTED DATA");
    expect(sys).toContain("END PATIENT-REPORTED DATA");
    expect(sys).toMatch(/not in the listed exercises/i);
    expect(sys.indexOf("BEGIN PATIENT-REPORTED DATA")).toBeLessThan(sys.indexOf("severity: 8/10"));
  });
});
