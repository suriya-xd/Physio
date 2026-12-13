import { useState } from "react";
import { MAX_MESSAGE_CHARS } from "../../shared/schemas";
import { targetLabel } from "../../shared/targets";
import type { useConsult } from "../state/useConsult";
import { ExercisePlanCard } from "./ExercisePlanCard";

export function ChatPanel({ consult }: { consult: ReturnType<typeof useConsult> }) {
  const { selection, messages, last, status, errorCode, send, skipToExercises, retry, startOver } = consult;
  const [text, setText] = useState("");
  if (!selection) return null;

  const sending = status === "sending";
  const referral = last?.kind === "referral";
  const planned = last?.kind === "plan" ? last : null;
  const finished = referral || planned !== null;
  const cannotContinue = status === "error" && errorCode === "invalid_request";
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
          finished && i === lastIndex ? null : (
            <li key={i} className={`msg msg-${m.role}`}>
              <p>{m.content}</p>
            </li>
          ),
        )}
      </ul>
      {planned && <ExercisePlanCard plan={planned.plan} />}
      {sending && <p role="status">Thinking…</p>}
      {status === "error" && (
        <div role="alert">
          {cannotContinue ? (
            <>
              <p>This conversation can't continue. Please start over.</p>
              <button type="button" onClick={startOver}>
                Start over
              </button>
            </>
          ) : (
            <>
              <p>Something went wrong reaching the assistant.</p>
              <button type="button" onClick={() => void retry()}>
                Retry
              </button>
            </>
          )}
        </div>
      )}
      {referral && <div role="alert">{last.message}</div>}
      {planned && (
        <button type="button" onClick={startOver}>
          Start over
        </button>
      )}
      {!finished && (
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
