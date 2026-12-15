import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runRegex } from "@/lib/tools/run-regex";

class TestWorker {
  static current: TestWorker;
  constructor() {
    TestWorker.current = this;
  }
  terminate = vi.fn();
  postMessage = vi.fn();
  onmessage?: (event: { data: unknown }) => void;
}

describe("single-pattern worker", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("Worker", TestWorker);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  it("keeps whitespace, starts the execution deadline only when ready and stops after success", async () => {
    const run = runRegex("  ", { pattern: " ", flags: "g" });
    const worker = TestWorker.current;
    await vi.advanceTimersByTimeAsync(4000);
    expect(worker.postMessage).not.toHaveBeenCalled();
    worker.onmessage!({ data: "ready" });
    expect(worker.postMessage).toHaveBeenCalledWith({
      input: "  ",
      options: { pattern: " ", flags: "g" },
    });
    worker.onmessage!({ data: { result: { matchCount: 2 } } });
    await expect(run).resolves.toEqual({ matchCount: 2 });
    expect(worker.terminate).toHaveBeenCalledOnce();
    expect(vi.getTimerCount()).toBe(0);
  });
  it("interrupts stuck runs and cancels superseded requests before they start", async () => {
    const run = runRegex("hello");
    TestWorker.current.onmessage!({ data: "ready" });
    const timedOut = expect(run).rejects.toThrow("2 seconds");
    await vi.advanceTimersByTimeAsync(2000);
    await timedOut;
    expect(TestWorker.current.terminate).toHaveBeenCalledOnce();
    const controller = new AbortController();
    const cancelled = runRegex("edited", {}, controller.signal);
    controller.abort();
    await expect(cancelled).rejects.toMatchObject({ name: "AbortError" });
    expect(TestWorker.current.terminate).toHaveBeenCalledOnce();
    expect(TestWorker.current.postMessage).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
  });
  it("reports syntax failures separately from worker startup failures", async () => {
    const invalid = runRegex("a", { pattern: "(" });
    TestWorker.current.onmessage!({ data: "ready" });
    TestWorker.current.onmessage!({ data: { error: "Invalid regex pattern" } });
    await expect(invalid).rejects.toThrow("Invalid regex pattern");
    const unavailable = expect(runRegex("a")).rejects.toThrow(
      "could not start"
    );
    await vi.advanceTimersByTimeAsync(15000);
    await unavailable;
    expect(TestWorker.current.terminate).toHaveBeenCalledOnce();
  });
});
