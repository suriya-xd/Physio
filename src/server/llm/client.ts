import { GoogleGenAI } from "@google/genai";
import { z } from "zod";
import type { ChatMessage } from "../../shared/types";

export interface StructuredRequest<T> {
  system: string;
  messages: ChatMessage[];
  schema: z.ZodType<T>;
  temperature?: number;
  maxOutputTokens?: number;
}

export interface LlmClient {
  structured<T>(req: StructuredRequest<T>): Promise<T>;
}

export class LlmRefusalError extends Error {
  constructor(message = "The model refused or blocked the request") {
    super(message);
    this.name = "LlmRefusalError";
  }
}

export class LlmOutputError extends Error {
  constructor(message = "The model returned invalid output") {
    super(message);
    this.name = "LlmOutputError";
  }
}

export const DEFAULT_GEMINI_MODEL = "gemini-3.1-flash-lite";

type GeminiLike = { models: Pick<GoogleGenAI["models"], "generateContent"> };

export function createGeminiLlm(ai?: GeminiLike, model?: string): LlmClient {
  let client = ai;
  return {
    async structured<T>(req: StructuredRequest<T>): Promise<T> {
      client ??= new GoogleGenAI({});
      const response = await client.models.generateContent({
        model: model ?? process.env.GEMINI_MODEL ?? DEFAULT_GEMINI_MODEL,
        contents: req.messages.map((m) => ({
          role: m.role === "assistant" ? "model" : "user",
          parts: [{ text: m.content }],
        })),
        config: {
          systemInstruction: req.system,
          responseMimeType: "application/json",
          responseJsonSchema: z.toJSONSchema(req.schema),
          temperature: req.temperature,
          maxOutputTokens: req.maxOutputTokens ?? 2048,
        },
      });
      const finish = response.candidates?.[0]?.finishReason as string | undefined;
      if (response.promptFeedback?.blockReason || finish === "SAFETY" || finish === "PROHIBITED_CONTENT") {
        throw new LlmRefusalError();
      }
      try {
        return req.schema.parse(JSON.parse(response.text ?? ""));
      } catch (e) {
        throw new LlmOutputError(`Invalid model output: ${e instanceof Error ? e.message : String(e)}`);
      }
    },
  };
}
