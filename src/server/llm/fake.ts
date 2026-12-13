import type { LlmClient, StructuredRequest } from "./client";

export function createFakeLlm(responses: unknown[]): LlmClient & { calls: StructuredRequest<unknown>[] } {
  const queue = [...responses];
  const calls: StructuredRequest<unknown>[] = [];
  return {
    calls,
    async structured<T>(req: StructuredRequest<T>): Promise<T> {
      calls.push(req as StructuredRequest<unknown>);
      if (queue.length === 0) throw new Error("Fake LLM response queue is empty");
      const next = queue.shift();
      if (next instanceof Error) throw next;
      return req.schema.parse(next);
    },
  };
}
