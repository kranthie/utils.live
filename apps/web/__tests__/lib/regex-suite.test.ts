import { describe, expect, it, vi } from "vitest";
import {
  editSuite,
  evaluateSuite,
  parseSuite,
  readDraft,
  type RegexSuite,
} from "@/lib/tools/regex-suite";

const fixture: RegexSuite = {
  version: 1,
  engine: "javascript",
  pattern: "(x)?",
  flags: "g",
  cases: [
    { input: "", match: true, captures: [null] },
    { input: "x", match: true, captures: ["x"] },
  ],
};

describe("portable regex suites", () => {
  it("round trips empty input, unparticipating groups and explicit captures", () => {
    expect(readDraft(editSuite(parseSuite(JSON.stringify(fixture))))).toEqual({
      suite: fixture,
    });
    expect(
      readDraft({
        ...editSuite(fixture),
        cases: [{ input: "", match: true, captures: "[]" }],
      })
    ).toMatchObject({ suite: { cases: [{ captures: [] }] } });
  });

  it("rejects oversized files, unsupported versions and incompatible case fields", () => {
    for (const value of [
      { ...fixture, version: 2 },
      { ...fixture, engine: "pcre" },
      { ...fixture, cases: [] },
      { ...fixture, cases: [{ input: "x", match: false, captures: [] }] },
      { ...fixture, cases: [{ input: "a".repeat(16001), match: false }] },
      { ...fixture, cases: Array(51).fill(fixture.cases[0]) },
    ]) {
      expect(() => parseSuite(JSON.stringify(value))).toThrow();
    }
    expect(() => parseSuite("€".repeat(400000))).toThrow("size");
  });

  it("refuses to save a pattern or flags that cannot be reopened", () => {
    const draft = editSuite(fixture);
    const pattern = "x".repeat(1000);
    const flags = "dgimsuvy";
    expect(readDraft({ ...draft, pattern, flags })).toMatchObject({
      suite: { pattern, flags },
    });
    expect(readDraft({ ...draft, pattern: pattern + "x" })).toEqual({
      invalidLength: true,
    });
    expect(readDraft({ ...draft, flags: flags + "x" })).toEqual({
      invalidLength: true,
    });
  });

  it("locates invalid expectations before saving or running", () => {
    const draft = editSuite(fixture);
    draft.cases[1]!.captures = "[false]";
    expect(readDraft(draft)).toEqual({ invalidCase: 2 });
  });

  it("terminates an unresponsive worker and cancels a superseded run", async () => {
    vi.useFakeTimers();
    class WaitingWorker {
      static current: WaitingWorker;
      constructor() {
        WaitingWorker.current = this;
      }
      terminate = vi.fn();
      postMessage = vi.fn();
      onmessage?: (event: { data: string }) => void;
    }
    vi.stubGlobal("Worker", WaitingWorker);
    try {
      const controller = new AbortController();
      const first = evaluateSuite(fixture, controller.signal);
      WaitingWorker.current.onmessage!({ data: "ready" });
      const timedOut = expect(first).rejects.toThrow("timeout");
      await vi.advanceTimersByTimeAsync(2000);
      await timedOut;
      expect(WaitingWorker.current.terminate).toHaveBeenCalledOnce();
      const second = evaluateSuite(fixture, controller.signal);
      controller.abort();
      await expect(second).rejects.toMatchObject({ name: "AbortError" });
      expect(WaitingWorker.current.terminate).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });
});
