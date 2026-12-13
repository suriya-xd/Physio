import { describe, it, expect } from "vitest";
import { TARGET_IDS, type TargetId } from "../../src/shared/targets";
import {
  RepositoryError,
  UNIVERSAL_SLOTS,
  getExercisesForTarget,
  getMuscleProfile,
  getRedFlagsForTarget,
  getSlotsForTarget,
  loadRepository,
  readRawRepository,
  repository as repo,
} from "../../src/server/knowledge/repository";

const rawRepo = readRawRepository() as { muscles: any[]; exercises: any[]; redFlags: any[] };

describe("repository", () => {
  it("every TargetId has a muscle entry and vice versa", () => {
    expect(repo.muscles.map((m) => m.id).sort()).toEqual([...TARGET_IDS].sort());
  });

  it("every referenced exercise and red flag exists", () => {
    const ex = new Set(repo.exercises.map((e) => e.id));
    const rf = new Set(repo.redFlags.map((f) => f.id));
    for (const m of repo.muscles) {
      m.exerciseIds.forEach((id) => expect(ex.has(id), `${m.id} -> ${id}`).toBe(true));
      m.redFlagIds.forEach((id) => expect(rf.has(id), `${m.id} -> ${id}`).toBe(true));
    }
  });

  it("exercises listed for a muscle target that muscle", () => {
    TARGET_IDS.forEach((id) => getExercisesForTarget(id).forEach((e) => expect(e.targets).toContain(id)));
  });

  it.each(TARGET_IDS)("%s has >=4 exercises incl. early-stage, stretch and strengthen", (id) => {
    const ex = getExercisesForTarget(id);
    expect(ex.length).toBeGreaterThanOrEqual(4);
    expect(ex.some((e) => e.stage !== "later")).toBe(true);
    expect(ex.some((e) => e.category === "stretch")).toBe(true);
    expect(ex.some((e) => e.category === "strengthen")).toBe(true);
  });

  it.each(TARGET_IDS)("%s slots: universal + >=1 required muscle slot, unique, sorted", (id) => {
    const slots = getSlotsForTarget(id);
    const ids = slots.map((s) => s.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(expect.arrayContaining(["onset_duration", "severity", "pain_character", "trigger_activity"]));
    expect(slots.some((s) => s.required && !UNIVERSAL_SLOTS.some((u) => u.id === s.id))).toBe(true);
    expect(slots.map((s) => s.priority)).toEqual([...slots.map((s) => s.priority)].sort((a, b) => a - b));
  });

  it("hamstrings and deltoid ask different muscle questions", () => {
    const own = (t: TargetId) =>
      getSlotsForTarget(t).map((s) => s.id).filter((i) => !UNIVERSAL_SLOTS.some((u) => u.id === i));
    expect(own("hamstrings")).toContain("sprint_kick_onset");
    expect(own("deltoid")).toContain("arm_raise_pain");
    expect(own("hamstrings")).not.toEqual(own("deltoid"));
  });

  it("calf red flags include dvt and complete_tear; all muscles get rhabdo", () => {
    expect(getRedFlagsForTarget("calf").map((f) => f.id)).toEqual(expect.arrayContaining(["dvt", "complete_tear"]));
    TARGET_IDS.forEach((id) => expect(getRedFlagsForTarget(id).map((f) => f.id)).toContain("rhabdo"));
  });

  it("red flag keywords are lowercase and non-empty", () => {
    for (const f of repo.redFlags) {
      expect(f.keywords.length).toBeGreaterThan(0);
      f.keywords.forEach((k) => expect(k).toBe(k.toLowerCase().trim()));
    }
  });

  it("keeps the specified red flag scoping", () => {
    const has = (t: TargetId, f: string) => getRedFlagsForTarget(t).some((x) => x.id === f);
    expect(has("erector_spinae", "cauda_equina")).toBe(true);
    expect(has("biceps_brachii", "complete_tear")).toBe(true);
    expect(has("upper_trapezius", "neuro_neck")).toBe(true);
    expect(has("deltoid", "cardiac")).toBe(false);
  });

  it("getMuscleProfile returns the profile", () => {
    expect(getMuscleProfile("calf").id).toBe("calf");
    expect(getMuscleProfile("calf").kind).toBe("muscle");
  });

  it("ids are unique lowercase (exercises kebab, slots/flags snake)", () => {
    const kebab = /^[a-z0-9]+(-[a-z0-9]+)*$/;
    const snake = /^[a-z0-9]+(_[a-z0-9]+)*$/;
    const exIds = repo.exercises.map((e) => e.id);
    expect(new Set(exIds).size).toBe(exIds.length);
    exIds.forEach((i) => expect(i).toMatch(kebab));
    const flagIds = repo.redFlags.map((f) => f.id);
    expect(new Set(flagIds).size).toBe(flagIds.length);
    flagIds.forEach((i) => expect(i).toMatch(snake));
    UNIVERSAL_SLOTS.forEach((s) => expect(s.id).toMatch(snake));
    repo.muscles.forEach((m) => m.slots.forEach((s) => expect(s.id).toMatch(snake)));
  });

  it("exercise content is sane", () => {
    for (const e of repo.exercises) {
      expect(e.instructions.length, e.id).toBeGreaterThanOrEqual(3);
      expect(e.defaultSets, e.id).toBeGreaterThan(0);
      expect(e.defaultReps !== null || e.defaultHoldSeconds !== null, e.id).toBe(true);
    }
  });

  it("loader throws on malformed entry", () => {
    expect(() => loadRepository({ ...rawRepo, exercises: [{ id: "x" }] })).toThrow(RepositoryError);
    expect(() =>
      loadRepository({
        ...rawRepo,
        muscles: rawRepo.muscles.map((m) => ({ ...m, exerciseIds: [...m.exerciseIds, "missing-ex"] })),
      }),
    ).toThrow(/missing-ex/);
  });

  it("loader throws on missing muscle, unknown red flag and slot clash", () => {
    expect(() => loadRepository({ ...rawRepo, muscles: rawRepo.muscles.slice(1) })).toThrow(RepositoryError);
    expect(() =>
      loadRepository({ ...rawRepo, muscles: rawRepo.muscles.map((m) => ({ ...m, redFlagIds: [...m.redFlagIds, "nope_flag"] })) }),
    ).toThrow(/nope_flag/);
    const clash = rawRepo.muscles.map((m, i) =>
      i === 0 ? { ...m, slots: [...m.slots, { id: "severity", question: "x", priority: 5, required: false }] } : m,
    );
    expect(() => loadRepository({ ...rawRepo, muscles: clash })).toThrow(/severity/);
  });
  it("night_pain keywords do not match ordinary night-time answers to muscle slots", () => {
    const flag = repo.redFlags.find((f) => f.id === "night_pain")!;
    const esc = (k: string) => k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const samples = [
      "it wakes me at night when I lie on it",
      "I get cramps at night",
      "pain at night when I roll onto that side",
    ];
    for (const text of samples)
      for (const k of flag.keywords) expect(new RegExp("\\b" + esc(k), "i").test(text), `${k} / ${text}`).toBe(false);
  });
});

describe("slot question voice", () => {
  it("is second person (questions can be shown to the user as the fallback)", () => {
    const all = [...UNIVERSAL_SLOTS, ...repo.muscles.flatMap((m) => m.slots)];
    for (const s of all) expect(s.question, s.id).not.toMatch(/\b(they|them|their)\b/i);
  });
});
