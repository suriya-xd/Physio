import { describe, it, expect } from "vitest";
import { getRedFlagsForTarget, getSlotsForTarget } from "../../src/server/knowledge/repository";
import {
  MAX_QUESTION_ROUNDS,
  MAX_QUESTIONS_PER_TURN,
  detectRedFlagKeywords,
  isReadyForPlan,
  nextMissingSlots,
} from "../../src/server/intake/state";

describe("nextMissingSlots", () => {
  it("skips slots already filled", () => {
    const next = nextMissingSlots("hamstrings", { onset_duration: "yesterday", severity: "6", pain_character: "sharp" });
    expect(next.map(s => s.id)).toEqual(["trigger_activity", "sprint_kick_onset"]);
  });
  it("returns at most max", () => expect(nextMissingSlots("calf", {}, 2)).toHaveLength(2));
  it("defaults to MAX_QUESTIONS_PER_TURN", () => {
    expect(MAX_QUESTIONS_PER_TURN).toBe(2);
    expect(nextMissingSlots("calf", {})).toHaveLength(MAX_QUESTIONS_PER_TURN);
  });
  it("orders by priority, with required slots before optional at equal priority", () => {
    const next = nextMissingSlots("hamstrings", { onset_duration: "a", severity: "b", pain_character: "c", trigger_activity: "d" }, 3);
    expect(next.map(s => s.id)).toEqual(["sprint_kick_onset", "sitting_pain", "stretch_vs_contraction"]);
    expect(next[0].required).toBe(true);
    expect(next[1].required).toBe(false);
  });
});

describe("isReadyForPlan", () => {
  it("ready when all required filled", () => {
    const filled = Object.fromEntries(getSlotsForTarget("hamstrings").filter(s => s.required).map(s => [s.id, "x"]));
    expect(isReadyForPlan("hamstrings", filled, 0)).toBe(true);
  });
  it("not ready while a required slot is missing", () => {
    expect(isReadyForPlan("calf", {}, 0)).toBe(false);
  });
  it("ready after 3 rounds even if incomplete", () => {
    expect(MAX_QUESTION_ROUNDS).toBe(3);
    expect(isReadyForPlan("calf", {}, 2)).toBe(false);
    expect(isReadyForPlan("calf", {}, 3)).toBe(true);
  });
});

describe("detectRedFlagKeywords", () => {
  it("detects late casual cauda equina flag", () => {
    const flags = detectRedFlagKeywords("erector_spinae", ["lower back aches", "since monday", "oh and I've had trouble controlling my Bladder"]);
    expect(flags.map(f => f.id)).toContain("cauda_equina");
  });
  it("matches stem keywords at a word start", () => {
    expect(detectRedFlagKeywords("erector_spinae", ["some incontinence lately"]).map(f => f.id)).toContain("cauda_equina");
  });
  it("requires a word start, not a mid-word match", () => {
    expect(detectRedFlagKeywords("biceps_brachii", ["an unpopular opinion"]).map(f => f.id)).not.toContain("complete_tear");
    expect(detectRedFlagKeywords("calf", ["I hurt it during my warm-up"]).map(f => f.id)).not.toContain("dvt");
  });
  it("biceps pop and bulge → complete_tear", () => {
    expect(detectRedFlagKeywords("biceps_brachii", ["felt a pop lifting a box, now there's a bulge"]).map(f => f.id)).toContain("complete_tear");
  });
  it("does not apply muscle-specific flags to other muscles", () => {
    expect(detectRedFlagKeywords("deltoid", ["my calf is warm"]).map(f => f.id)).not.toContain("dvt");
  });
  it("is case-insensitive", () => {
    expect(detectRedFlagKeywords("calf", ["My CALF IS SWOLLEN"]).map(f => f.id)).toContain("dvt");
  });
  it("normalises curly apostrophes so can’t matches the keyword can't", () => {
    const flags = detectRedFlagKeywords("calf", ["I can’t put weight on it"]);
    expect(flags.map(f => f.id)).toContain("major_trauma");
    expect(detectRedFlagKeywords("calf", ["I can‘t put weight on it"]).map(f => f.id)).toContain("major_trauma");
  });
  it("returns each flag at most once, in getRedFlagsForTarget order", () => {
    const flags = detectRedFlagKeywords("calf", ["my calf is swollen", "the calf is swollen and hot and swollen", "after a flight"]);
    const ids = flags.map(f => f.id);
    expect(ids.filter(id => id === "dvt")).toHaveLength(1);
    const order = getRedFlagsForTarget("calf").map(f => f.id);
    expect(ids).toEqual([...ids].sort((a, b) => order.indexOf(a) - order.indexOf(b)));
  });

  it("bare 'saddle' (bike saddle) is not cauda equina", () => {
    expect(detectRedFlagKeywords("gluteus_maximus", ["it hurts on the bike saddle"]).map((f) => f.id)).not.toContain("cauda_equina");
    expect(detectRedFlagKeywords("gluteus_maximus", ["numb in the saddle area"]).map((f) => f.id)).toContain("cauda_equina");
  });
  it("'blood pressure' is not an abdominal red flag, 'blood in' is", () => {
    expect(detectRedFlagKeywords("rectus_abdominis", ["my blood pressure is fine"]).map((f) => f.id)).not.toContain("non_msk_abdomen");
    expect(detectRedFlagKeywords("rectus_abdominis", ["there is blood in my stool"]).map((f) => f.id)).toContain("non_msk_abdomen");
  });
  it("'bulging' lump → complete_tear", () => {
    expect(detectRedFlagKeywords("biceps_brachii", ["there's a bulging lump"]).map((f) => f.id)).toContain("complete_tear");
  });
});
