import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { TARGET_IDS, type TargetId } from "../../shared/targets";

export class RepositoryError extends Error {
  constructor(message: string, public readonly offendingId?: string) {
    super(message);
    this.name = "RepositoryError";
  }
}

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SNAKE = /^[a-z0-9]+(_[a-z0-9]+)*$/;

const TargetIdSchema = z.enum(TARGET_IDS as [TargetId, ...TargetId[]]);

const SlotDefSchema = z.object({
  id: z.string().regex(SNAKE),
  question: z.string().min(1),
  priority: z.number().int().min(1),
  required: z.boolean(),
});

const RedFlagDefSchema = z.object({
  id: z.string().regex(SNAKE),
  label: z.string().min(1),
  keywords: z.array(z.string().min(1).refine((k) => k === k.toLowerCase().trim(), "keywords must be lowercase")).min(1),
  appliesTo: z.union([z.literal("all"), z.array(TargetIdSchema).min(1)]),
});

const ExerciseDefSchema = z.object({
  id: z.string().regex(KEBAB),
  name: z.string().min(1),
  category: z.enum(["stretch", "isometric", "strengthen", "mobility", "self-release"]),
  targets: z.array(TargetIdSchema).min(1),
  instructions: z.array(z.string().min(1)).min(3),
  defaultSets: z.number().int().min(1),
  defaultReps: z.number().int().min(1).nullable(),
  defaultHoldSeconds: z.number().int().min(1).nullable(),
  avoidIf: z.array(z.string().min(1)),
  stage: z.enum(["early", "later", "any"]),
});

const MuscleProfileSchema = z.object({
  id: TargetIdSchema,
  kind: z.literal("muscle"),
  name: z.string().min(1),
  commonPainPatterns: z.array(z.string().min(1)).min(1),
  typicalCauses: z.array(z.string().min(1)).min(1),
  slots: z.array(SlotDefSchema).min(1),
  redFlagIds: z.array(z.string().regex(SNAKE)),
  exerciseIds: z.array(z.string().regex(KEBAB)).min(1),
});

export type SlotDef = z.infer<typeof SlotDefSchema>;
export type RedFlagDef = z.infer<typeof RedFlagDefSchema>;
export type ExerciseDef = z.infer<typeof ExerciseDefSchema>;
export type MuscleProfile = z.infer<typeof MuscleProfileSchema>;

export interface Repository {
  muscles: MuscleProfile[];
  exercises: ExerciseDef[];
  redFlags: RedFlagDef[];
}

export const UNIVERSAL_SLOTS: SlotDef[] = [
  { id: "onset_duration", priority: 1, required: true, question: "When did it start, and how long has it been going on (sudden vs gradual)?" },
  { id: "severity", priority: 2, required: true, question: "How bad is the pain right now on a 0-10 scale (10 = worst imaginable)?" },
  { id: "pain_character", priority: 3, required: true, question: "What does the pain feel like: sharp, dull, aching, burning or cramping?" },
  { id: "trigger_activity", priority: 4, required: true, question: "What were you doing when it started, and has your training or activity recently been new or increased?" },
  { id: "stretch_vs_contraction", priority: 6, required: false, question: "Does it hurt more when the muscle is stretched or when it is contracting/working?" },
  { id: "bruising_swelling", priority: 6, required: false, question: "Is there any visible bruising or swelling?" },
  { id: "tightness_cramping", priority: 7, required: false, question: "Does the muscle feel tight or does it cramp or spasm?" },
  { id: "aggravating", priority: 7, required: false, question: "What movements or positions make it worse?" },
  { id: "easing", priority: 8, required: false, question: "What eases it (rest, heat, movement, medication)?" },
  { id: "activity_level", priority: 8, required: false, question: "How active are you normally, and what sport or work do you do?" },
  { id: "prior_treatment", priority: 9, required: false, question: "Have you had this before or tried any treatment already?" },
];

function fail(message: string, id?: string): never {
  throw new RepositoryError(id ? `${message} (${id})` : message, id);
}

function parseList<T>(schema: z.ZodType<T>, raw: unknown, what: string): T[] {
  if (!Array.isArray(raw)) fail(`${what} must be an array`);
  return raw.map((item, i) => {
    const res = schema.safeParse(item);
    if (!res.success) {
      const id = (item as { id?: unknown } | null)?.id;
      const label = typeof id === "string" ? id : `${what}[${i}]`;
      fail(`Invalid ${what} entry: ${res.error.issues.map((x) => `${x.path.join(".")}: ${x.message}`).join("; ")}`, label);
    }
    return res.data;
  });
}

function assertUnique(ids: string[], what: string): void {
  const seen = new Set<string>();
  for (const id of ids) {
    if (seen.has(id)) fail(`Duplicate ${what} id`, id);
    seen.add(id);
  }
}

export function loadRepository(raw: { muscles: unknown; exercises: unknown; redFlags: unknown } = readRawRepository()): Repository {
  const muscles = parseList(MuscleProfileSchema, raw.muscles, "muscles");
  const exercises = parseList(ExerciseDefSchema, raw.exercises, "exercises");
  const redFlags = parseList(RedFlagDefSchema, raw.redFlags, "redFlags");

  assertUnique(muscles.map((m) => m.id), "muscle");
  assertUnique(exercises.map((e) => e.id), "exercise");
  assertUnique(redFlags.map((f) => f.id), "red flag");

  for (const id of TARGET_IDS) if (!muscles.some((m) => m.id === id)) fail("Missing muscle entry", id);

  const exerciseById = new Map(exercises.map((e) => [e.id, e]));
  const flagById = new Map(redFlags.map((f) => [f.id, f]));
  const universalIds = new Set(UNIVERSAL_SLOTS.map((s) => s.id));

  for (const m of muscles) {
    assertUnique(m.slots.map((s) => s.id), `slot of ${m.id}`);
    for (const s of m.slots) if (universalIds.has(s.id)) fail(`Muscle ${m.id} redefines universal slot`, s.id);
    if (!m.slots.some((s) => s.required)) fail(`Muscle ${m.id} has no required slot`, m.id);

    for (const exId of m.exerciseIds) {
      const ex = exerciseById.get(exId);
      if (!ex) fail(`Muscle ${m.id} references unknown exercise`, exId);
      if (!ex.targets.includes(m.id)) fail(`Exercise does not list ${m.id} in its targets`, exId);
    }
    for (const flagId of m.redFlagIds) {
      const flag = flagById.get(flagId);
      if (!flag) fail(`Muscle ${m.id} references unknown red flag`, flagId);
      if (flag.appliesTo === "all" || !flag.appliesTo.includes(m.id)) fail(`Red flag does not apply to ${m.id}`, flagId);
    }
  }

  for (const f of redFlags) {
    if (f.appliesTo === "all") continue;
    for (const t of f.appliesTo) {
      const m = muscles.find((x) => x.id === t);
      if (m && !m.redFlagIds.includes(f.id)) fail(`Red flag applies to ${t} but is not in its redFlagIds`, f.id);
    }
  }

  return { muscles, exercises, redFlags };
}

function readJson(name: string): unknown {
  const path = fileURLToPath(new URL(`../../../data/repository/${name}.json`, import.meta.url));
  return JSON.parse(fs.readFileSync(path, "utf8"));
}

export function readRawRepository(): { muscles: unknown; exercises: unknown; redFlags: unknown } {
  return { muscles: readJson("muscles"), exercises: readJson("exercises"), redFlags: readJson("redFlags") };
}

export const repository: Repository = loadRepository();

function profile(id: TargetId): MuscleProfile {
  const m = repository.muscles.find((x) => x.id === id);
  if (!m) throw new RepositoryError("Unknown target", id);
  return m;
}

export function getMuscleProfile(id: TargetId): MuscleProfile {
  return profile(id);
}

export function getSlotsForTarget(id: TargetId): SlotDef[] {
  return [...UNIVERSAL_SLOTS, ...profile(id).slots].sort((a, b) => a.priority - b.priority);
}

export function getRedFlagsForTarget(id: TargetId): RedFlagDef[] {
  return repository.redFlags.filter((f) => f.appliesTo === "all" || f.appliesTo.includes(id));
}

export function getExercisesForTarget(id: TargetId): ExerciseDef[] {
  const byId = new Map(repository.exercises.map((e) => [e.id, e]));
  return profile(id).exerciseIds.map((x) => byId.get(x)!);
}
