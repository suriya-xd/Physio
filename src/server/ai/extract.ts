import { z } from "zod";
import type { LlmClient } from "../llm/client";
import type { ChatMessage, Selection } from "../../shared/types";
import { getRedFlagsForTarget, getSlotsForTarget } from "../knowledge/repository";
import type { FilledSlots } from "../intake/state";
import { baseContext, llmMessages } from "./prompt";

const ExtractSchema = z.object({
  slots: z.array(z.object({ id: z.string(), value: z.string() })),
  redFlagIds: z.array(z.string()),
});

const MAX_SLOT_VALUE_CHARS = 300;

export async function extractContext(
  llm: LlmClient,
  sel: Selection,
  messages: ChatMessage[],
): Promise<{ filled: FilledSlots; redFlagIds: string[] }> {
  const slots = getSlotsForTarget(sel.targetId);
  const flags = getRedFlagsForTarget(sel.targetId);
  const system = [
    baseContext(sel),
    "",
    "Task: read the conversation and record which of the following information the patient has actually given.",
    "Mark a slot only when the user really provided that information; give a short value summarising their answer. Leave out slots they have not addressed.",
    "Slots (id: question):",
    ...slots.map((s) => `${s.id}: ${s.question}`),
    "",
    "Red flags (id: label). Include a red flag id only when the user describes it:",
    ...flags.map((f) => `${f.id}: ${f.label}`),
  ].join("\n");

  const out = await llm.structured({ system, messages: llmMessages(messages), schema: ExtractSchema, temperature: 0.1 });

  const slotIds = new Set(slots.map((s) => s.id));
  const flagIds = new Set(flags.map((f) => f.id));
  const filled: FilledSlots = {};
  for (const { id, value } of out.slots) {
    const v = value.trim().slice(0, MAX_SLOT_VALUE_CHARS);
    if (slotIds.has(id) && v) filled[id] = v;
  }
  const redFlagIds = [...new Set(out.redFlagIds.filter((id) => flagIds.has(id)))];
  return { filled, redFlagIds };
}
