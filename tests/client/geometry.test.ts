import { describe, it, expect } from "vitest";
import { normalizeTransform, classifyPoint } from "../../src/client/scene/geometry";

describe("geometry", () => {
  it("normalizes a 2-unit-tall model offset in space", () => {
    const { scale, offset } = normalizeTransform({ min: [-1, 5, -0.5], max: [1, 7, 0.5] });
    expect(scale).toBeCloseTo(0.9);
    expect(offset).toEqual([0, expect.closeTo(-4.5), 0]);
  });
  it("separates quadriceps from hamstrings by front/back", () => {
    expect(classifyPoint([0.10, 0.72, 0.08], "male")).toEqual({ targetId: "quadriceps", side: "left" });
    expect(classifyPoint([0.10, 0.72, -0.08], "male")).toEqual({ targetId: "hamstrings", side: "left" });
  });
  it("separates biceps from triceps", () => {
    expect(classifyPoint([0.24, 1.27, 0.05], "male")!.targetId).toBe("biceps_brachii");
    expect(classifyPoint([0.24, 1.27, -0.05], "male")!.targetId).toBe("triceps_brachii");
  });
  it("left vs right calf", () => {
    expect(classifyPoint([0.10, 0.30, -0.06], "male")).toEqual({ targetId: "calf", side: "left" });
    expect(classifyPoint([-0.10, 0.30, -0.06], "male")).toEqual({ targetId: "calf", side: "right" });
  });
  it("uses female anchors", () => expect(classifyPoint([0.17, 0.97, -0.04], "female")).toEqual({ targetId: "gluteus_medius", side: "left" }));
  it("returns null on the knee joint", () => expect(classifyPoint([0.10, 0.50, 0.03], "male")).toBeNull());
  it("returns null on the ankle and far away", () => {
    expect(classifyPoint([0.10, 0.06, 0.03], "male")).toBeNull();
    expect(classifyPoint([2, 2, 2], "male")).toBeNull();
  });
});
