import { useState } from "react";
import { MAX_MESSAGE_CHARS } from "../../shared/schemas";
import { targetLabel } from "../../shared/targets";
import type { useConsult } from "../state/useConsult";
import { ExercisePlanCard } from "./ExercisePlanCard";

export function ChatPanel({ consult }: { consult: ReturnType<typeof useConsult> }) {
  const { selection, messages, last, status, send, skipToExercises, retry } = consult;
  const [text, setText] = useState("");
  if (!selection) return null;

  const sending = status === "sending";
  const referral = last?.kind === "referral";
  const hasUserMessage = messages.some((m) => m.role === "user");
  const lastIndex = messages.length - 1;

  const submit = () => {
    const t = text.trim();
    if (!t || sending) return;
    setText("");
    void send(t);
  };

  return (
    <div className="chat-panel">
      <h2>{targetLabel(selection)}</h2>
      <ul className="messages">
        {messages.map((m, i) =>
          referral && i === lastIndex ? null : (
          <li key={i} className={`msg msg-${m.role}`}>
            <p>{m.content}</p>
            {i === lastIndex && m.role === "assistant" && last?.kind === "plan" && (
              <ExercisePlanCard plan={last.plan} />
            )}
          </li>
          ),
        )}
      </ul>
      {sending && <p role="status">Thinking…</p>}
      {status === "error" && (
        <div role="alert">
          <p>Something went wrong reaching the assistant.</p>
          <button type="button" onClick={() => void retry()}>
            Retry
          </button>
        </div>
      )}
      {referral && <div role="alert">{last.message}</div>}
      {!referral && (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <input
            aria-label="Describe your pain"
            value={text}
            maxLength={MAX_MESSAGE_CHARS}
            onChange={(e) => setText(e.target.value)}
          />
          <button type="submit" disabled={!text.trim() || sending}>
            Send
          </button>
          <button type="button" disabled={!hasUserMessage || sending} onClick={() => void skipToExercises()}>
            Skip to exercises
          </button>
        </form>
      )}
    </div>
  );
}
