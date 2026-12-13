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
  { id: "upper_trapezius", label: "Upper trapezius", pluralLabel: "Upper trapezius", group: "Neck/upper back", sided: true, anchors: [[0.08, 1.5, -0.04]] },
  { id: "deltoid", label: "Deltoid", pluralLabel: "Deltoids", group: "Shoulder/chest", sided: true, anchors: [[0.21, 1.44, 0]], femaleAnchors: [[0.19, 1.42, 0]] },
  { id: "pectoralis_major", label: "Pectoralis major", pluralLabel: "Pectoralis major", group: "Shoulder/chest", sided: true, anchors: [[0.09, 1.34, 0.11]], femaleAnchors: [[0.08, 1.33, 0.12]] },
  { id: "latissimus_dorsi", label: "Latissimus dorsi", pluralLabel: "Latissimus dorsi", group: "Back", sided: true, anchors: [[0.13, 1.28, -0.08], [0.14, 1.18, -0.07]] },
  { id: "erector_spinae", label: "Erector spinae", pluralLabel: "Erector spinae", group: "Back", sided: true, anchors: [[0.04, 1.15, -0.11], [0.04, 0.98, -0.1]] },
  { id: "biceps_brachii", label: "Biceps brachii", pluralLabel: "Biceps brachii", group: "Arm", sided: true, anchors: [[0.24, 1.27, 0.04]] },
  { id: "triceps_brachii", label: "Triceps brachii", pluralLabel: "Triceps brachii", group: "Arm", sided: true, anchors: [[0.24, 1.27, -0.04]] },
  { id: "forearm_flexors", label: "Forearm flexors", pluralLabel: "Forearm flexors", group: "Arm", sided: true, anchors: [[0.27, 0.97, 0.03]] },
  { id: "forearm_extensors", label: "Forearm extensors", pluralLabel: "Forearm extensors", group: "Arm", sided: true, anchors: [[0.27, 0.97, -0.03]] },
  { id: "rectus_abdominis", label: "Rectus abdominis", pluralLabel: "Rectus abdominis", group: "Core", sided: false, anchors: [[0, 1.15, 0.12], [0, 1.0, 0.12]] },
  { id: "obliques", label: "Obliques", pluralLabel: "Obliques", group: "Core", sided: true, anchors: [[0.13, 1.05, 0.06]] },
  { id: "gluteus_maximus", label: "Gluteus maximus", pluralLabel: "Gluteus maximus", group: "Hip", sided: true, anchors: [[0.09, 0.88, -0.11]], femaleAnchors: [[0.1, 0.88, -0.12]] },
  { id: "gluteus_medius", label: "Gluteus medius", pluralLabel: "Gluteus medius", group: "Hip", sided: true, anchors: [[0.15, 0.97, -0.04]], femaleAnchors: [[0.17, 0.97, -0.04]] },
  { id: "hip_flexors", label: "Hip flexors", pluralLabel: "Hip flexors", group: "Hip", sided: true, anchors: [[0.09, 0.9, 0.08]] },
  { id: "quadriceps", label: "Quadriceps", pluralLabel: "Quadriceps", group: "Thigh", sided: true, anchors: [[0.1, 0.8, 0.07], [0.1, 0.64, 0.07]] },
  { id: "hamstrings", label: "Hamstrings", pluralLabel: "Hamstrings", group: "Thigh", sided: true, anchors: [[0.1, 0.8, -0.07], [0.1, 0.64, -0.07]] },
  { id: "adductors", label: "Adductors", pluralLabel: "Adductors", group: "Thigh", sided: true, anchors: [[0.05, 0.72, 0]] },
  { id: "calf", label: "Calf", pluralLabel: "Calves", group: "Lower leg", sided: true, anchors: [[0.1, 0.38, -0.06], [0.1, 0.24, -0.05]] },
  { id: "tibialis_anterior", label: "Tibialis anterior", pluralLabel: "Tibialis anterior", group: "Lower leg", sided: true, anchors: [[0.11, 0.34, 0.05], [0.11, 0.22, 0.05]] },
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
