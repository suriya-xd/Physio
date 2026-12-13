import { describe, it, expect } from "vitest";
import { TARGETS, TARGET_IDS, TARGET_GROUPS, targetLabel } from "../../src/shared/targets";

describe("targets", () => {
  it("has exactly the 19 V1 muscles, all kind muscle", () => {
    expect(TARGET_IDS).toHaveLength(19);
    TARGET_IDS.forEach((id) => expect(TARGETS[id].kind).toBe("muscle"));
  });
  it("every target appears in exactly one group", () => {
    expect(TARGET_GROUPS.flatMap((g) => g.ids).sort()).toEqual([...TARGET_IDS].sort());
  });
  it("sided anchors use positive x (model's left)", () => {
    for (const id of TARGET_IDS)
      if (TARGETS[id].sided)
        for (const [x] of [...TARGETS[id].anchors, ...(TARGETS[id].femaleAnchors ?? [])])
          expect(x).toBeGreaterThan(0);
  });
  it("only rectus abdominis is unsided", () => {
    expect(TARGET_IDS.filter((id) => !TARGETS[id].sided)).toEqual(["rectus_abdominis"]);
  });
  it("formats labels", () => {
    expect(targetLabel({ targetId: "hamstrings", side: "left" })).toBe("Left hamstrings");
    expect(targetLabel({ targetId: "calf", side: "both" })).toBe("Both calves");
    expect(targetLabel({ targetId: "rectus_abdominis", side: "center" })).toBe("Rectus abdominis");
  });
});
