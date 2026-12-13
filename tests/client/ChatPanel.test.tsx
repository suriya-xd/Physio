import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ChatPanel } from "../../src/client/components/ChatPanel";
import type { ChatResponse } from "../../src/shared/types";

type Consult = Parameters<typeof ChatPanel>[0]["consult"];

function make(over: Partial<Consult> = {}): Consult {
  return {
    bodyType: "male",
    setBodyType: vi.fn(),
    selection: { targetId: "hamstrings", side: "left", bodyType: "male" },
    pick: vi.fn(),
    select: vi.fn(),
    marker: null,
    pickHint: null,
    messages: [],
    last: null,
    status: "idle",
    send: vi.fn().mockResolvedValue(undefined),
    skipToExercises: vi.fn().mockResolvedValue(undefined),
    retry: vi.fn().mockResolvedValue(undefined),
    startOver: vi.fn(),
    errorCode: null,
    ...over,
  };
}

const plan: ChatResponse = {
  kind: "plan",
  message: "Here is your plan",
  plan: {
    summary: "Gentle hamstring work",
    exercises: [
      { exerciseId: "a", name: "Bridge", instructions: ["Lift hips"], sets: 3, reps: null, holdSeconds: 10, frequency: "daily", rationale: "Loads gently" },
      { exerciseId: "b", name: "Stretch", instructions: ["Reach"], sets: 2, reps: 10, holdSeconds: null, frequency: "daily", rationale: "Mobility" },
    ],
    cautions: ["Go slow"],
    stopIf: ["Pain increases"],
  },
};

describe("ChatPanel", () => {
  it("send disabled for whitespace", async () => {
    const consult = make();
    render(<ChatPanel consult={consult} />);
    const send = screen.getByRole("button", { name: "Send" });
    expect(send).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Describe your pain"), "   ");
    expect(send).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Describe your pain"), "ouch");
    expect(send).toBeEnabled();
    await userEvent.click(send);
    expect(consult.send).toHaveBeenCalledWith("ouch");
  });

  it("renders question then plan card with exercise names", () => {
    const { rerender } = render(
      <ChatPanel
        consult={make({
          messages: [{ role: "user", content: "hurts" }, { role: "assistant", content: "Where?" }],
          last: { kind: "question", message: "Where?", askedSlotIds: [] },
        })}
      />,
    );
    expect(screen.getByText("Where?")).toBeInTheDocument();
    rerender(
      <ChatPanel
        consult={make({
          messages: [{ role: "user", content: "hurts" }, { role: "assistant", content: "Here is your plan" }],
          last: plan,
        })}
      />,
    );
    expect(screen.getByText("Bridge")).toBeInTheDocument();
    expect(screen.getByText("Stretch")).toBeInTheDocument();
    expect(screen.getByText("3 sets × hold 10 s — daily")).toBeInTheDocument();
    expect(screen.getByText("Pain increases")).toBeInTheDocument();
  });

  it("referral shows alert and hides input", () => {
    render(
      <ChatPanel
        consult={make({
          messages: [{ role: "user", content: "x" }, { role: "assistant", content: "See a doctor" }],
          last: { kind: "referral", message: "See a doctor", redFlags: ["f"] },
        })}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("See a doctor");
    expect(screen.queryByLabelText("Describe your pain")).not.toBeInTheDocument();
  });

  it("shows error with retry", async () => {
    const consult = make({ status: "error", messages: [{ role: "user", content: "hi" }] });
    render(<ChatPanel consult={consult} />);
    expect(screen.getByText("Something went wrong reaching the assistant.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(consult.retry).toHaveBeenCalled();
  });

  it("shows Thinking while sending and enables skip only after a user message", () => {
    const { rerender } = render(<ChatPanel consult={make()} />);
    expect(screen.getByRole("button", { name: "Skip to exercises" })).toBeDisabled();
    rerender(<ChatPanel consult={make({ status: "sending", messages: [{ role: "user", content: "hi" }] })} />);
    expect(screen.getByText("Thinking…")).toBeInTheDocument();
  });

  it("plan ends the consultation: card kept, no duplicate bubble, input and skip hidden, Start over works", async () => {
    const consult = make({
      messages: [{ role: "user", content: "hurts" }, { role: "assistant", content: plan.message }],
      last: plan,
    });
    render(<ChatPanel consult={consult} />);
    expect(screen.getByText("Bridge")).toBeInTheDocument();
    expect(screen.queryByText("Here is your plan")).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Describe your pain")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Skip to exercises" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Start over" }));
    expect(consult.startOver).toHaveBeenCalled();
  });

  it("invalid_request error offers Start over instead of Retry", async () => {
    const consult = make({ status: "error", errorCode: "invalid_request", messages: [{ role: "user", content: "hi" }] });
    render(<ChatPanel consult={consult} />);
    expect(screen.getByText("This conversation can't continue. Please start over.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Retry" })).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Start over" }));
    expect(consult.startOver).toHaveBeenCalled();
    expect(consult.retry).not.toHaveBeenCalled();
  });
});
