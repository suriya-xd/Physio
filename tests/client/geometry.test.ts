import { describe, it, expect } from "vitest";
import { normalizeTransform, classifyPoint, facingAngle } from "../../src/client/scene/geometry";

// Points are surface points of the bundled MakeHuman models (public/models/*.glb) in normalized space.
describe("geometry", () => {
  it("normalizes a 2-unit-tall model offset in space", () => {
    const { scale, offset } = normalizeTransform({ min: [-1, 5, -0.5], max: [1, 7, 0.5] });
    expect(scale).toBeCloseTo(0.9);
    expect(offset).toEqual([0, expect.closeTo(-4.5), 0]);
  });
  it("separates quadriceps from hamstrings by front/back", () => {
    expect(classifyPoint([0.12, 0.70, -0.03], "male")).toEqual({ targetId: "quadriceps", side: "left" });
    expect(classifyPoint([0.12, 0.70, -0.19], "male")).toEqual({ targetId: "hamstrings", side: "left" });
  });
  it("separates biceps from triceps", () => {
    expect(classifyPoint([0.37, 1.25, -0.05], "male")!.targetId).toBe("biceps_brachii");
    expect(classifyPoint([0.34, 1.25, -0.16], "male")!.targetId).toBe("triceps_brachii");
  });
  it("separates forearm flexors from extensors", () => {
    expect(classifyPoint([0.47, 1.13, 0.07], "male")!.targetId).toBe("forearm_flexors");
    expect(classifyPoint([0.52, 1.09, 0.05], "male")!.targetId).toBe("forearm_extensors");
  });
  it("left vs right calf", () => {
    expect(classifyPoint([0.19, 0.35, -0.20], "male")).toEqual({ targetId: "calf", side: "left" });
    expect(classifyPoint([-0.19, 0.35, -0.20], "male")).toEqual({ targetId: "calf", side: "right" });
  });
  it("uses female anchors", () => {
    // Back of the female lower leg: the male anchors would call this point tibialis anterior.
    expect(classifyPoint([0.157, 0.29, -0.144], "female")).toEqual({ targetId: "calf", side: "left" });
    expect(classifyPoint([0.157, 0.29, -0.144], "male")!.targetId).toBe("tibialis_anterior");
  });
  it("returns null on the knee joint", () => {
    expect(classifyPoint([0.172, 0.504, -0.072], "male")).toBeNull();
    expect(classifyPoint([0.152, 0.501, -0.002], "female")).toBeNull();
  });
  it("returns null on the hand and head", () => {
    expect(classifyPoint([0.565, 0.972, 0.222], "male")).toBeNull();
    expect(classifyPoint([0.53, 0.975, 0.197], "female")).toBeNull();
    expect(classifyPoint([0, 1.645, 0.03], "male")).toBeNull();
  });
  it("returns null on the ankle and far away", () => {
    expect(classifyPoint([0.208, 0.071, -0.048], "male")).toBeNull();
    expect(classifyPoint([2, 2, 2], "male")).toBeNull();
  });
});

describe("facingAngle", () => {
  it("faces the front for front muscles and the back for back muscles", () => {
    expect(facingAngle({ targetId: "quadriceps", side: "left" })).toBe(0);
    expect(facingAngle({ targetId: "hamstrings", side: "left" })).toBeCloseTo(Math.PI);
  });
  it("turns to the muscle's own side for side muscles, and faces the front for both sides", () => {
    expect(facingAngle({ targetId: "deltoid", side: "left" })).toBeCloseTo(Math.PI / 2);
    expect(facingAngle({ targetId: "deltoid", side: "right" })).toBeCloseTo(-Math.PI / 2);
    expect(facingAngle({ targetId: "obliques", side: "both" })).toBe(0);
  });
});
