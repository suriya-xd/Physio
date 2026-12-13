import type { Side } from "./types";

export type TargetId =
  | "upper_trapezius"
  | "deltoid"
  | "pectoralis_major"
  | "latissimus_dorsi"
  | "erector_spinae"
  | "biceps_brachii"
  | "triceps_brachii"
  | "forearm_flexors"
  | "forearm_extensors"
  | "rectus_abdominis"
  | "obliques"
  | "gluteus_maximus"
  | "gluteus_medius"
  | "hip_flexors"
  | "quadriceps"
  | "hamstrings"
  | "adductors"
  | "calf"
  | "tibialis_anterior";

export type TargetKind = "muscle";
export type Vec3 = [number, number, number];

export interface TargetDef {
  id: TargetId;
  kind: TargetKind;
  label: string;
  pluralLabel: string;
  group: string;
  sided: boolean;
  /** Body-model space: height 1.8, feet at y=0, faces +z, model's left is +x. */
  anchors: Vec3[];
  femaleAnchors?: Vec3[];
}

type Row = Omit<TargetDef, "kind">;

const rows: Row[] = [
  { id: "upper_trapezius", label: "Upper trapezius", pluralLabel: "Upper trapezius", group: "Neck/upper back", sided: true, anchors: [[0.1, 1.489, -0.213]], femaleAnchors: [[0.088, 1.479, -0.17]] },
  { id: "deltoid", label: "Deltoid", pluralLabel: "Deltoids", group: "Shoulder/chest", sided: true, anchors: [[0.291, 1.39, -0.129]], femaleAnchors: [[0.278, 1.371, -0.116]] },
  { id: "pectoralis_major", label: "Pectoralis major", pluralLabel: "Pectoralis major", group: "Shoulder/chest", sided: true, anchors: [[0.072, 1.321, 0.007]], femaleAnchors: [[0.092, 1.319, 0.063]] },
  { id: "latissimus_dorsi", label: "Latissimus dorsi", pluralLabel: "Latissimus dorsi", group: "Back", sided: true, anchors: [[0.123, 1.27, -0.205], [0.1, 1.167, -0.187]], femaleAnchors: [[0.091, 1.276, -0.149], [0.107, 1.164, -0.116]] },
  { id: "erector_spinae", label: "Erector spinae", pluralLabel: "Erector spinae", group: "Back", sided: true, anchors: [[0.04, 1.159, -0.205], [0.042, 1.048, -0.215]], femaleAnchors: [[0.052, 1.161, -0.136], [0.029, 1.037, -0.166]] },
  { id: "biceps_brachii", label: "Biceps brachii", pluralLabel: "Biceps brachii", group: "Arm", sided: true, anchors: [[0.381, 1.241, -0.05]], femaleAnchors: [[0.359, 1.248, -0.045]] },
  { id: "triceps_brachii", label: "Triceps brachii", pluralLabel: "Triceps brachii", group: "Arm", sided: true, anchors: [[0.338, 1.25, -0.165]], femaleAnchors: [[0.31, 1.259, -0.134]] },
  { id: "forearm_flexors", label: "Forearm flexors", pluralLabel: "Forearm flexors", group: "Arm", sided: true, anchors: [[0.407, 1.191, -0.011], [0.475, 1.133, 0.069]], femaleAnchors: [[0.395, 1.193, 0], [0.447, 1.126, 0.066]] },
  { id: "forearm_extensors", label: "Forearm extensors", pluralLabel: "Forearm extensors", group: "Arm", sided: true, anchors: [[0.455, 1.162, -0.06], [0.521, 1.093, 0.05]], femaleAnchors: [[0.429, 1.161, -0.048], [0.475, 1.103, 0.03]] },
  { id: "rectus_abdominis", label: "Rectus abdominis", pluralLabel: "Rectus abdominis", group: "Core", sided: false, anchors: [[0, 1.141, -0.008], [0.04, 1.039, -0.007]], femaleAnchors: [[0, 1.141, 0.046], [0.038, 1.06, 0.048]] },
  { id: "obliques", label: "Obliques", pluralLabel: "Obliques", group: "Core", sided: true, anchors: [[0.144, 1.075, -0.117]], femaleAnchors: [[0.151, 1.088, -0.079]] },
  { id: "gluteus_maximus", label: "Gluteus maximus", pluralLabel: "Gluteus maximus", group: "Hip", sided: true, anchors: [[0.083, 0.891, -0.236]], femaleAnchors: [[0.089, 0.869, -0.204]] },
  { id: "gluteus_medius", label: "Gluteus medius", pluralLabel: "Gluteus medius", group: "Hip", sided: true, anchors: [[0.166, 0.958, -0.104]], femaleAnchors: [[0.179, 0.972, -0.073]] },
  { id: "hip_flexors", label: "Hip flexors", pluralLabel: "Hip flexors", group: "Hip", sided: true, anchors: [[0.086, 0.882, -0.027]], femaleAnchors: [[0.114, 0.881, 0.022]] },
  { id: "quadriceps", label: "Quadriceps", pluralLabel: "Quadriceps", group: "Thigh", sided: true, anchors: [[0.119, 0.739, -0.023], [0.123, 0.638, -0.043]], femaleAnchors: [[0.11, 0.744, 0.039], [0.148, 0.629, 0.024]] },
  { id: "hamstrings", label: "Hamstrings", pluralLabel: "Hamstrings", group: "Thigh", sided: true, anchors: [[0.113, 0.757, -0.197], [0.143, 0.629, -0.181]], femaleAnchors: [[0.133, 0.754, -0.138], [0.144, 0.616, -0.125]] },
  { id: "adductors", label: "Adductors", pluralLabel: "Adductors", group: "Thigh", sided: true, anchors: [[0.051, 0.712, -0.145]], femaleAnchors: [[0.063, 0.72, -0.118]] },
  { id: "calf", label: "Calf", pluralLabel: "Calves", group: "Lower leg", sided: true, anchors: [[0.188, 0.411, -0.211], [0.195, 0.293, -0.197]], femaleAnchors: [[0.174, 0.394, -0.153], [0.157, 0.29, -0.144]] },
  { id: "tibialis_anterior", label: "Tibialis anterior", pluralLabel: "Tibialis anterior", group: "Lower leg", sided: true, anchors: [[0.199, 0.35, -0.09], [0.176, 0.282, -0.1]], femaleAnchors: [[0.179, 0.372, -0.03], [0.176, 0.278, -0.041]] },
];

export const TARGETS = Object.fromEntries(
  rows.map((r) => [r.id, { ...r, kind: "muscle" as const }]),
) as Record<TargetId, TargetDef>;

export const TARGET_IDS: TargetId[] = rows.map((r) => r.id);

export const TARGET_GROUPS: { name: string; ids: TargetId[] }[] = rows.reduce(
  (groups, r) => {
    const g = groups.find((x) => x.name === r.group);
    if (g) g.ids.push(r.id);
    else groups.push({ name: r.group, ids: [r.id] });
    return groups;
  },
  [] as { name: string; ids: TargetId[] }[],
);

const SIDE_PREFIX: Record<Side, string> = { left: "Left ", right: "Right ", both: "Both ", center: "" };

export function targetLabel(sel: { targetId: TargetId; side: Side }): string {
  const def = TARGETS[sel.targetId];
  const name = sel.side === "both" ? def.pluralLabel : def.label;
  const prefix = SIDE_PREFIX[sel.side];
  return prefix ? prefix + name.charAt(0).toLowerCase() + name.slice(1) : name;
}
