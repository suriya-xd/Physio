import { useCallback, useRef, useState } from "react";
import type { BodyType, ChatMessage, ChatRequest, ChatResponse, Selection, Side } from "../../shared/types";
import type { TargetId, Vec3 } from "../../shared/targets";
import type { PickEvent } from "../scene/BodyViewer";
import { NOT_SELECTABLE_HINT, postChat } from "../api";

const SKIP_MESSAGE = "Please skip the questions and suggest exercises now.";
type Status = "idle" | "sending" | "error";
type Pick = { targetId: TargetId; side: Side };

export function useConsult() {
  const [bodyType, setBodyTypeState] = useState<BodyType>("male");
  const [target, setTarget] = useState<Pick | null>(null);
  const [marker, setMarker] = useState<Vec3 | null>(null);
  const [pickHint, setPickHint] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [last, setLast] = useState<ChatResponse | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [errorCode, setErrorCode] = useState<string | null>(null);

  // Refs give callbacks the latest values and let us drop stale responses.
  const targetRef = useRef<Pick | null>(null);
  const bodyTypeRef = useRef<BodyType>("male");
  const messagesRef = useRef<ChatMessage[]>([]);
  const statusRef = useRef<Status>("idle");
  const pendingRef = useRef<ChatRequest | null>(null);
  const generation = useRef(0);

  const setStatusBoth = (s: Status) => {
    statusRef.current = s;
    setStatus(s);
  };
  const setMessagesBoth = (m: ChatMessage[]) => {
    messagesRef.current = m;
    setMessages(m);
  };

  const resetConversation = () => {
    generation.current += 1;
    pendingRef.current = null;
    setMessagesBoth([]);
    setLast(null);
    setErrorCode(null);
    setStatusBoth("idle");
  };

  const selection: Selection | null = target ? { ...target, bodyType } : null;

  const execute = async (req: ChatRequest) => {
    const gen = generation.current;
    pendingRef.current = req;
    setErrorCode(null);
    setStatusBoth("sending");
    try {
      const response = await postChat(req);
      if (gen !== generation.current) return;
      setMessagesBoth([...req.messages, { role: "assistant", content: response.message }]);
      setLast(response);
      pendingRef.current = null;
      setStatusBoth("idle");
    } catch (err) {
      if (gen !== generation.current) return;
      setErrorCode(err instanceof Error ? err.message : "ai_unavailable");
      setStatusBoth("error");
    }
  };

  const applySelect = (v: Pick): boolean => {
    const cur = targetRef.current;
    if (cur && cur.targetId === v.targetId && cur.side === v.side) return false;
    targetRef.current = { targetId: v.targetId, side: v.side };
    setTarget(targetRef.current);
    resetConversation();
    return true;
  };

  const select = useCallback((v: Pick) => {
    const changed = applySelect(v);
    if (changed) setMarker(null);
    setPickHint(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pick = useCallback((p: PickEvent) => {
    if (!p.hit) {
      setPickHint(NOT_SELECTABLE_HINT);
      return;
    }
    applySelect(p.hit);
    setMarker(p.point);
    setPickHint(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setBodyType = useCallback((b: BodyType) => {
    if (bodyTypeRef.current === b) return;
    bodyTypeRef.current = b;
    setBodyTypeState(b);
    setMarker(null);
    resetConversation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const send = useCallback(async (text: string) => {
    const trimmed = text.trim();
    const t = targetRef.current;
    if (!trimmed || !t || statusRef.current === "sending") return;
    const next: ChatMessage[] = [...messagesRef.current, { role: "user", content: trimmed }];
    setMessagesBoth(next);
    await execute({ selection: { ...t, bodyType: bodyTypeRef.current }, messages: next });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const skipToExercises = useCallback(async () => {
    const t = targetRef.current;
    if (!t || statusRef.current === "sending") return;
    if (!messagesRef.current.some((m) => m.role === "user")) return;
    const next: ChatMessage[] = [...messagesRef.current, { role: "user", content: SKIP_MESSAGE }];
    setMessagesBoth(next);
    await execute({
      selection: { ...t, bodyType: bodyTypeRef.current },
      messages: next,
      skipQuestions: true,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const startOver = useCallback(() => {
    resetConversation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const retry = useCallback(async () => {
    const req = pendingRef.current;
    if (!req || statusRef.current === "sending") return;
    await execute(req);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return {
    bodyType,
    setBodyType,
    selection,
    pick,
    select,
    marker,
    pickHint,
    messages,
    last,
    status,
    errorCode,
    send,
    skipToExercises,
    retry,
    startOver,
  };
}
