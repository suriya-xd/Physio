import type { TargetId } from "./targets";

export type BodyType = "male" | "female";
export type Side = "left" | "right" | "both" | "center";

export interface Selection {
  targetId: TargetId;
  side: Side;
  bodyType: BodyType;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export interface ChatRequest {
  selection: Selection;
  messages: ChatMessage[];
  skipQuestions?: boolean;
}

export interface PrescribedExercise {
  exerciseId: string;
  name: string;
  instructions: string[];
  sets: number;
  reps: number | null;
  holdSeconds: number | null;
  frequency: string;
  rationale: string;
}

export interface ExercisePlan {
  summary: string;
  exercises: PrescribedExercise[];
  cautions: string[];
  stopIf: string[];
}

export type ChatResponse =
  | { kind: "question"; message: string; askedSlotIds: string[] }
  | { kind: "plan"; message: string; plan: ExercisePlan }
  | { kind: "referral"; message: string; redFlags: string[] };
