import type { TargetId } from "../../shared/targets";
import { getRedFlagsForTarget, getSlotsForTarget, type RedFlagDef, type SlotDef } from "../knowledge/repository";

export const MAX_QUESTIONS_PER_TURN = 2;
export const MAX_QUESTION_ROUNDS = 3;

/** Slot id → short summary of the user's answer. */
export type FilledSlots = Record<string, string>;

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Lowercase and map curly apostrophes to straight ones so "can’t" matches "can't". */
function normalise(text: string): string {
  return text.toLowerCase().replace(/[‘’]/g, "'");
}

export function nextMissingSlots(
  targetId: TargetId,
  filled: FilledSlots,
  max: number = MAX_QUESTIONS_PER_TURN,
): SlotDef[] {
  return getSlotsForTarget(targetId)
    .filter(slot => filled[slot.id] === undefined)
    .sort((a, b) => a.priority - b.priority || Number(b.required) - Number(a.required))
    .slice(0, max);
}

export function isReadyForPlan(targetId: TargetId, filled: FilledSlots, questionRounds: number): boolean {
  if (questionRounds >= MAX_QUESTION_ROUNDS) return true;
  return getSlotsForTarget(targetId)
    .filter(slot => slot.required)
    .every(slot => filled[slot.id] !== undefined);
}

/**
 * Keywords match case-insensitively at a word start only, so stems such as
 * "incontinen" match "incontinence" while "pop" does not match "unpopular".
 */
export function detectRedFlagKeywords(targetId: TargetId, userTexts: string[]): RedFlagDef[] {
  const texts = userTexts.map(normalise);
  return getRedFlagsForTarget(targetId).filter(flag =>
    flag.keywords.some(keyword => {
      const pattern = new RegExp("\\b" + escapeRegExp(normalise(keyword)));
      return texts.some(text => pattern.test(text));
    }),
  );
}
