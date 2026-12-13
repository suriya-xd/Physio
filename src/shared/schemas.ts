import { z } from "zod";
import { TARGET_IDS, type TargetId } from "./targets";

export const MAX_MESSAGE_CHARS = 2000;
export const MAX_MESSAGES = 40;

const SelectionSchema = z.object({
  targetId: z.enum(TARGET_IDS as [TargetId, ...TargetId[]]),
  side: z.enum(["left", "right", "both", "center"]),
  bodyType: z.enum(["male", "female"]),
});

const ChatMessageSchema = z.object({
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(MAX_MESSAGE_CHARS),
});

export const ChatRequestSchema = z.object({
  selection: SelectionSchema,
  messages: z
    .array(ChatMessageSchema)
    .min(1)
    .max(MAX_MESSAGES)
    .refine((m) => m.at(-1)?.role === "user", { message: "last message must be from the user" }),
  skipQuestions: z.boolean().optional(),
});
