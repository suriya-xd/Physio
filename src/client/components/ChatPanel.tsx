import { useEffect, useRef, useState } from "react";
import { MAX_MESSAGE_CHARS } from "../../shared/schemas";
import { targetLabel } from "../../shared/targets";
import type { useConsult } from "../state/useConsult";
import { ExercisePlanCard } from "./ExercisePlanCard";

export function ChatPanel({ consult }: { consult: ReturnType<typeof useConsult> }) {
  const { selection, messages, last, status, errorCode, send, skipToExercises, retry, startOver } = consult;
  const [text, setText] = useState("");
  const end = useRef<HTMLDivElement>(null);
  const planTop = useRef<HTMLDivElement>(null);
  const count = messages.length;
  const hasPlan = last?.kind === "plan";

  // Keep the newest message in view, gliding there unless the visitor asked for less motion.
  // A plan is read from its top, so it scrolls to its start instead of its end.
  useEffect(() => {
    if (count === 0 && status !== "sending") return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches === true;
    const el = hasPlan ? planTop.current : end.current;
    el?.scrollIntoView?.({ behavior: reduce ? "auto" : "smooth", block: hasPlan ? "start" : "nearest" });
  }, [count, status, hasPlan]);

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
      {planned && (
        <div ref={planTop} className="plan-anchor">
          <ExercisePlanCard plan={planned.plan} />
        </div>
      )}
      {sending && (
        <p role="status" className="thinking">
          Thinking…
        </p>
      )}
      {status === "error" && (
        <div role="alert">
          {cannotContinue ? (
            <>
              <p>This conversation can't continue. Please start over.</p>
              <button type="button" className="btn btn--secondary" onClick={startOver}>
                Start over
              </button>
            </>
          ) : (
            <>
              <p>Something went wrong reaching the assistant.</p>
              <button type="button" className="btn btn--secondary" onClick={() => void retry()}>
                Retry
              </button>
            </>
          )}
        </div>
      )}
      {referral && (
        <div role="alert" className="referral">
          {last.message}
        </div>
      )}
      {planned && (
        <button type="button" className="btn btn--secondary" onClick={startOver}>
          Start over
        </button>
      )}
      <div ref={end} aria-hidden="true" />
      {!finished && (
        <form
          className="composer"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <label htmlFor="chat-input">Describe your pain</label>
          <input
            id="chat-input"
            value={text}
            maxLength={MAX_MESSAGE_CHARS}
            onChange={(e) => setText(e.target.value)}
          />
          <button type="submit" className="btn btn--primary" disabled={!text.trim() || sending}>
            Send
          </button>
          <button type="button" className="btn btn--secondary" disabled={!hasUserMessage || sending} onClick={() => void skipToExercises()}>
            Skip to exercises
          </button>
        </form>
      )}
    </div>
  );
}
