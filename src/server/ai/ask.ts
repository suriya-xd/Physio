import { z } from "zod";
import type { LlmClient } from "../llm/client";
import type { ChatMessage, Selection } from "../../shared/types";
import type { SlotDef } from "../knowledge/repository";
import { baseContext, llmMessages } from "./prompt";

const AskSchema = z.object({ message: z.string() });

export async function phraseQuestions(
  llm: LlmClient,
  sel: Selection,
  slots: SlotDef[],
  messages: ChatMessage[],
): Promise<string> {
  const system = [
    baseContext(sel),
    "",
    "Task: write one short, warm message that asks the patient the questions below, one question per item, in plain language.",
    "Ask only these questions. Do not give exercise advice or any diagnosis.",
    "Questions (id: question):",
    ...slots.map((s) => `${s.id}: ${s.question}`),
  ].join("\n");
  const out = await llm.structured({ system, messages: llmMessages(messages), schema: AskSchema, temperature: 0.4 });
  return out.message;
}
