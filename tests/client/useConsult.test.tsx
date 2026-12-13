import { renderHook, act } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useConsult } from "../../src/client/state/useConsult";
import { ChatRequestSchema } from "../../src/shared/schemas";
import { NOT_SELECTABLE_HINT } from "../../src/client/api";

const question = { kind: "question", message: "Where exactly?", askedSlotIds: ["a"] };
let fetchMock: ReturnType<typeof vi.fn>;

function ok(body: unknown) {
  return { ok: true, status: 200, json: async () => body };
}
function bodies() {
  return fetchMock.mock.calls.map((c) => JSON.parse((c[1] as RequestInit).body as string));
}

beforeEach(() => {
  fetchMock = vi.fn().mockResolvedValue(ok(question));
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe("useConsult", () => {
  it("send posts selection and full history", async () => {
    const { result } = renderHook(() => useConsult());
    act(() => result.current.select({ targetId: "hamstrings", side: "left" }));
    await act(() => result.current.send("  my leg hurts "));
    await act(() => result.current.send("sharp"));
    expect(bodies()[0]).toEqual({
      selection: { targetId: "hamstrings", side: "left", bodyType: "male" },
      messages: [{ role: "user", content: "my leg hurts" }],
    });
    expect(bodies()[1].messages).toEqual([
      { role: "user", content: "my leg hurts" },
      { role: "assistant", content: "Where exactly?" },
      { role: "user", content: "sharp" },
    ]);
    expect(result.current.last).toEqual(question);
  });

  it("changing target resets messages", async () => {
    const { result } = renderHook(() => useConsult());
    act(() => result.current.select({ targetId: "hamstrings", side: "left" }));
    await act(() => result.current.send("hi"));
    act(() => result.current.select({ targetId: "quadriceps", side: "left" }));
    expect(result.current.messages).toEqual([]);
    expect(result.current.last).toBeNull();
  });

  it("changing side resets messages", async () => {
    const { result } = renderHook(() => useConsult());
    act(() => result.current.select({ targetId: "hamstrings", side: "left" }));
    await act(() => result.current.send("hi"));
    act(() => result.current.select({ targetId: "hamstrings", side: "right" }));
    expect(result.current.messages).toEqual([]);
  });

  it("selecting the same target again keeps the conversation", async () => {
    const { result } = renderHook(() => useConsult());
    act(() => result.current.select({ targetId: "hamstrings", side: "left" }));
    await act(() => result.current.send("hi"));
    act(() => result.current.select({ targetId: "hamstrings", side: "left" }));
    expect(result.current.messages).toHaveLength(2);
  });

  it("null pick sets not-selectable hint and keeps selection", () => {
    const { result } = renderHook(() => useConsult());
    act(() => result.current.select({ targetId: "hamstrings", side: "left" }));
    act(() => result.current.pick({ point: [0, 1, 0], hit: null }));
    expect(result.current.pickHint).toBe(NOT_SELECTABLE_HINT);
    expect(result.current.selection?.targetId).toBe("hamstrings");
  });

  it("hit pick clears hint and sets marker", () => {
    const { result } = renderHook(() => useConsult());
    act(() => result.current.pick({ point: [0, 1, 0], hit: null }));
    act(() => result.current.pick({ point: [0.1, 1, 0.2], hit: { targetId: "biceps_brachii", side: "left" } }));
    expect(result.current.pickHint).toBeNull();
    expect(result.current.marker).toEqual([0.1, 1, 0.2]);
    expect(result.current.selection).toEqual({ targetId: "biceps_brachii", side: "left", bodyType: "male" });
    act(() => result.current.select({ targetId: "triceps_brachii", side: "left" }));
    expect(result.current.marker).toBeNull();
  });

  it("setBodyType keeps target, clears conversation and marker", async () => {
    const { result } = renderHook(() => useConsult());
    act(() => result.current.pick({ point: [0, 1, 0], hit: { targetId: "biceps_brachii", side: "left" } }));
    await act(() => result.current.send("hi"));
    act(() => result.current.setBodyType("female"));
    expect(result.current.selection).toEqual({ targetId: "biceps_brachii", side: "left", bodyType: "female" });
    expect(result.current.messages).toEqual([]);
    expect(result.current.marker).toBeNull();
  });

  it("error keeps message and retry resends identical body", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 502, json: async () => ({ error: "ai_unavailable" }) });
    const { result } = renderHook(() => useConsult());
    act(() => result.current.select({ targetId: "hamstrings", side: "left" }));
    await act(() => result.current.send("hi"));
    expect(result.current.status).toBe("error");
    expect(result.current.messages).toEqual([{ role: "user", content: "hi" }]);
    await act(() => result.current.retry());
    expect(bodies()[1]).toEqual(bodies()[0]);
    expect(result.current.status).toBe("idle");
    expect(result.current.messages).toHaveLength(2);
  });

  it("keeps the error code and startOver clears conversation but keeps the selection", async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 400, json: async () => ({ error: "invalid_request" }) });
    const { result } = renderHook(() => useConsult());
    act(() => result.current.select({ targetId: "hamstrings", side: "left" }));
    expect(result.current.errorCode).toBeNull();
    await act(() => result.current.send("hi"));
    expect(result.current.status).toBe("error");
    expect(result.current.errorCode).toBe("invalid_request");
    act(() => result.current.startOver());
    expect(result.current.messages).toEqual([]);
    expect(result.current.last).toBeNull();
    expect(result.current.status).toBe("idle");
    expect(result.current.errorCode).toBeNull();
    expect(result.current.selection).toMatchObject({ targetId: "hamstrings", side: "left" });
    await act(() => result.current.send("again"));
    expect(bodies()[1].messages).toEqual([{ role: "user", content: "again" }]);
  });

  it("skipToExercises sets skipQuestions true", async () => {
    const { result } = renderHook(() => useConsult());
    act(() => result.current.select({ targetId: "hamstrings", side: "left" }));
    await act(() => result.current.skipToExercises());
    expect(fetchMock).not.toHaveBeenCalled();
    await act(() => result.current.send("hi"));
    await act(() => result.current.skipToExercises());
    const body = bodies()[1];
    expect(body.skipQuestions).toBe(true);
    expect(body.messages).toHaveLength(3);
    expect(body.messages[2]).toEqual({
      role: "user",
      content: "Please skip the questions and suggest exercises now.",
    });
    expect(ChatRequestSchema.safeParse(body).success).toBe(true);
    expect(result.current.messages[2].role).toBe("user");
  });

  function deferred() {
    let resolve!: (v: unknown) => void;
    let reject!: (e: unknown) => void;
    const promise = new Promise((res, rej) => {
      resolve = res;
      reject = rej;
    });
    return { promise, resolve, reject };
  }

  it("drops a response arriving after select", async () => {
    const d = deferred();
    fetchMock.mockReturnValueOnce(d.promise);
    const { result } = renderHook(() => useConsult());
    act(() => result.current.select({ targetId: "hamstrings", side: "left" }));
    let p!: Promise<void>;
    act(() => {
      p = result.current.send("hi");
    });
    act(() => result.current.select({ targetId: "quadriceps", side: "left" }));
    await act(async () => {
      d.resolve(ok(question));
      await p;
    });
    expect(result.current.messages).toEqual([]);
    expect(result.current.last).toBeNull();
    expect(result.current.status).toBe("idle");
  });

  it("drops a response arriving after setBodyType", async () => {
    const d = deferred();
    fetchMock.mockReturnValueOnce(d.promise);
    const { result } = renderHook(() => useConsult());
    act(() => result.current.select({ targetId: "hamstrings", side: "left" }));
    let p!: Promise<void>;
    act(() => {
      p = result.current.send("hi");
    });
    act(() => result.current.setBodyType("female"));
    await act(async () => {
      d.resolve(ok(question));
      await p;
    });
    expect(result.current.messages).toEqual([]);
    expect(result.current.last).toBeNull();
  });

  it("drops a late error after a reset", async () => {
    const d = deferred();
    fetchMock.mockReturnValueOnce(d.promise);
    const { result } = renderHook(() => useConsult());
    act(() => result.current.select({ targetId: "hamstrings", side: "left" }));
    let p!: Promise<void>;
    act(() => {
      p = result.current.send("hi");
    });
    act(() => result.current.select({ targetId: "quadriceps", side: "left" }));
    await act(async () => {
      d.reject(new Error("boom"));
      await p;
    });
    expect(result.current.status).toBe("idle");
    expect(result.current.messages).toEqual([]);
  });

  it("ignores send while a request is in flight", async () => {
    const d = deferred();
    fetchMock.mockReturnValueOnce(d.promise);
    const { result } = renderHook(() => useConsult());
    act(() => result.current.select({ targetId: "hamstrings", side: "left" }));
    let p!: Promise<void>;
    act(() => {
      p = result.current.send("first");
    });
    await act(() => result.current.send("second"));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await act(async () => {
      d.resolve(ok(question));
      await p;
    });
    expect(result.current.messages).toHaveLength(2);
  });
});
