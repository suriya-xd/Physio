import { TARGETS, TARGET_IDS, type TargetId, type Vec3 } from "../../shared/targets";
import type { BodyType, Side } from "../../shared/types";

export const PICK_THRESHOLD = 0.12;
const MODEL_HEIGHT = 1.8;

/** Scale the model so its height is 1.8 units, feet at y=0, centred on x/z. */
export function normalizeTransform(box: { min: Vec3; max: Vec3 }): { scale: number; offset: Vec3 } {
  const { min, max } = box;
  const scale = MODEL_HEIGHT / (max[1] - min[1]);
  const cx = (min[0] + max[0]) / 2;
  const cz = (min[2] + max[2]) / 2;
  // `0 - x` rather than `-x` so a zero centre yields +0, not -0.
  return {
    scale,
    offset: [0 - cx * scale, 0 - min[1] * scale, 0 - cz * scale],
  };
}

function distance(a: Vec3, b: Vec3): number {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  const dz = a[2] - b[2];
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * Map a click point to the nearest V1 muscle, or null if nothing is within
 * PICK_THRESHOLD. The point is mirrored to |x| so both sides share anchors;
 * the original sign of x decides left/right.
 */
export function classifyPoint(p: Vec3, bodyType: BodyType): { targetId: TargetId; side: Side } | null {
  const mirrored: Vec3 = [Math.abs(p[0]), p[1], p[2]];
  let best: TargetId | null = null;
  let bestDistance = Infinity;
  for (const id of TARGET_IDS) {
    const def = TARGETS[id];
    const anchors = bodyType === "female" && def.femaleAnchors ? def.femaleAnchors : def.anchors;
    for (const anchor of anchors) {
      const d = distance(mirrored, anchor);
      if (d < bestDistance) {
        bestDistance = d;
        best = id;
      }
    }
  }
  if (best === null || bestDistance > PICK_THRESHOLD) return null;
  const side: Side = TARGETS[best].sided ? (p[0] >= 0 ? "left" : "right") : "center";
  return { targetId: best, side };
}

/** Which way the camera faces each muscle from: the side it is best seen on. */
const FACING: Record<TargetId, "front" | "back" | "side"> = {
  upper_trapezius: "back", deltoid: "side", pectoralis_major: "front", latissimus_dorsi: "back",
  erector_spinae: "back", biceps_brachii: "front", triceps_brachii: "back", forearm_flexors: "front",
  forearm_extensors: "back", rectus_abdominis: "front", obliques: "side", gluteus_maximus: "back",
  gluteus_medius: "side", hip_flexors: "front", quadriceps: "front", hamstrings: "back",
  adductors: "front", calf: "back", tibialis_anterior: "front",
};

/** The camera's azimuth (round the vertical axis) that faces the muscle: 0 is the front, pi the back. */
export function facingAngle(focus: { targetId: TargetId; side: Side }): number {
  const facing = FACING[focus.targetId];
  if (facing === "back") return Math.PI;
  if (facing === "side" && (focus.side === "left" || focus.side === "right"))
    return focus.side === "left" ? Math.PI / 2 : -Math.PI / 2; // the model's left is +x
  return 0;
}
