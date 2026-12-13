import type { ChatRequest, ChatResponse } from "../shared/types";

export const NOT_SELECTABLE_HINT =
  "That spot isn't selectable yet — this version covers major muscles. Pick the closest muscle from the list.";

export async function postChat(req: ChatRequest): Promise<ChatResponse> {
  const res = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(req),
  });
  if (!res.ok) {
    let code = "ai_unavailable";
    try {
      const body = (await res.json()) as { error?: string };
      if (body.error) code = body.error;
    } catch {
      // non-JSON error body: keep default
    }
    throw new Error(code);
  }
  return (await res.json()) as ChatResponse;
}
