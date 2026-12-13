import { MAX_MESSAGE_CHARS } from "../shared/schemas";
import type { ChatRequest, ChatResponse } from "../shared/types";
import { LlmRefusalError, type LlmClient } from "./llm/client";
import { getRedFlagsForTarget } from "./knowledge/repository";
import { detectRedFlagKeywords, isReadyForPlan, nextMissingSlots } from "./intake/state";
import { extractContext } from "./ai/extract";
import { phraseQuestions } from "./ai/ask";
import { generatePlan } from "./ai/plan";

export const REFERRAL_MESSAGE =
  "Some of what you've described can be a sign of something that needs a medical professional to look at in person. Please don't start exercises for this yet — contact a doctor or physiotherapist soon. If symptoms are severe or getting worse quickly, seek urgent care or call your local emergency number.";

export const DEFAULT_STOP_IF = [
  "Pain becomes sharp or rises noticeably above your usual level during or after an exercise",
  "New numbness, tingling, swelling or bruising appears",
];

export const DEFAULT_PLAN_SUMMARY = "Here are some gentle exercises to start with for this muscle.";

// Assistant messages are stored in client history and re-sent, so they must satisfy the request schema.
function capMessage(text: string): string {
  return text.length <= MAX_MESSAGE_CHARS ? text : text.slice(0, MAX_MESSAGE_CHARS - 1) + "…";
}

function referral(labels: string[]): ChatResponse {
  return { kind: "referral", message: REFERRAL_MESSAGE, redFlags: [...new Set(labels)] };
}

export async function runTurn(llm: LlmClient, req: ChatRequest): Promise<ChatResponse> {
  const sel = req.selection;
  const userTexts = req.messages.filter((m) => m.role === "user").map((m) => m.content);

  const keywordHits = detectRedFlagKeywords(sel.targetId, userTexts);
  if (keywordHits.length > 0) return referral(keywordHits.map((f) => f.label));

  try {
    const { filled, redFlagIds } = await extractContext(llm, sel, req.messages);
    if (redFlagIds.length > 0) {
      const labels = getRedFlagsForTarget(sel.targetId).filter((f) => redFlagIds.includes(f.id)).map((f) => f.label);
      return referral(labels);
    }

    const questionRounds = req.messages.filter((m) => m.role === "assistant").length;
    if (req.skipQuestions || isReadyForPlan(sel.targetId, filled, questionRounds)) {
      const plan = await generatePlan(llm, sel, filled, req.messages);
      if (plan.stopIf.length === 0) plan.stopIf = [...DEFAULT_STOP_IF];
      return { kind: "plan", message: capMessage(plan.summary.trim() || DEFAULT_PLAN_SUMMARY), plan };
    }

    const slots = nextMissingSlots(sel.targetId, filled);
    const phrased = await phraseQuestions(llm, sel, slots, req.messages);
    const message = phrased.trim() ? phrased : slots.map((s) => s.question).join("\n");
    return { kind: "question", message: capMessage(message), askedSlotIds: slots.map((s) => s.id) };
  } catch (err) {
    if (err instanceof LlmRefusalError) return referral([]);
    throw err;
  }
}
