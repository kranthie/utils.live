import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { startToolHandoff, takeToolHandoff } from "@/lib/tools/tool-handoff";
import {
  restoreStep,
  rememberSource,
  rememberOnTraversal,
} from "@/lib/tools/workflow-return";

const source = {
  destination: "json/formatter",
  input: '{"id":"LOCAL-DRAFT-43"}',
  options: { indent: 0, sortKeys: false },
  interactive: true,
};
const target = {
  destination: "json/path-query",
  input: source.input,
  options: { query: "id" },
};

beforeEach(() => {
  vi.useFakeTimers();
  history.replaceState({ existing: true }, "");
});
afterEach(() => {
  window.dispatchEvent(new Event("pagehide"));
  history.replaceState(null, "");
  vi.restoreAllMocks();
  vi.useRealTimers();
});

it("stores only opaque history markers and consumes a draft once at the matching entry", () => {
  const fragment = startToolHandoff(target, source);
  const from = history.state as { toolStep: unknown };
  expect(from.toolStep).toBeTypeOf("string");
  expect(from).toEqual({ existing: true, toolStep: from.toolStep });
  expect([fragment, JSON.stringify(from)].join(" ")).not.toContain(
    "LOCAL-DRAFT-43"
  );
  history.replaceState({ existing: true }, "");
  const transfer = takeToolHandoff(target.destination, fragment);
  expect(transfer).toMatchObject(target);
  expect(transfer?.entryId).toBe(
    (history.state as { toolStep: unknown }).toolStep
  );
  expect(transfer?.entryId).not.toBe(from.toolStep);
  expect(takeToolHandoff(target.destination, fragment)).toBeUndefined();
  history.replaceState(from, "");
  expect(restoreStep(target.destination)).toBeUndefined();
  expect(restoreStep(source.destination)).toEqual({
    ...source,
    entryId: from.toolStep,
  });
  expect(restoreStep(source.destination)).toBeUndefined();
});

it("expires on time even in a tab where cleanup timers have not fired", () => {
  rememberSource(source);
  vi.setSystemTime(Date.now() + 300001);
  const expired: unknown = history.state;
  rememberOnTraversal("linked", expired, target);
  history.replaceState({ toolStep: "linked" }, "");
  expect(restoreStep(target.destination)).toBeUndefined();
  history.replaceState(expired, "");
  expect(restoreStep(source.destination)).toBeUndefined();
  rememberSource(source);
  vi.advanceTimersByTime(300000);
  expect(restoreStep(source.destination)).toBeUndefined();
  rememberSource(source);
  window.dispatchEvent(new Event("pagehide"));
  expect(restoreStep(source.destination)).toBeUndefined();
});

it("does not retain a cleared target or a draft for unrelated navigation", () => {
  rememberSource(source);
  const from = history.state as { toolStep: unknown };
  for (const [state, value] of [
    [from, { ...target, input: "" }],
    [null, target],
    [{ toolStep: "destination" }, target],
    [{ toolStep: "unrelated" }, target],
  ] as const) {
    rememberOnTraversal("destination", state, value);
    history.replaceState({ toolStep: "destination" }, "");
    expect(restoreStep(target.destination)).toBeUndefined();
  }
});

it("bounds the number of inactive documents even if history is very long", () => {
  const visits: unknown[] = [];
  for (let n = 0; n < 12; n++) {
    history.replaceState({}, "");
    rememberSource({ ...source, input: String(n) });
    visits.push(history.state);
  }
  history.replaceState(visits[0], "");
  expect(restoreStep(source.destination)).toBeUndefined();
  history.replaceState(visits.at(-1), "");
  expect(restoreStep(source.destination)?.input).toBe("11");
});

it("a normal transfer still works when history edits are unavailable", () => {
  vi.spyOn(history, "replaceState").mockImplementationOnce(() => {
    throw new DOMException("disabled");
  });
  const fragment = startToolHandoff(target, source);
  expect(takeToolHandoff(target.destination, fragment)).toEqual(target);
  expect(restoreStep(source.destination)).toBeUndefined();
});

it("leaves unrelated non-object navigation state untouched", () => {
  history.replaceState("previous-entry", "");
  const fragment = startToolHandoff(target, source);
  expect(history.state).toBe("previous-entry");
  expect(takeToolHandoff(target.destination, fragment)).toEqual(target);
});

it("a standalone transfer leaves history and return state alone", () => {
  const fragment = startToolHandoff(target);
  expect(takeToolHandoff(target.destination, fragment)).toEqual(target);
  expect(history.state).toEqual({ existing: true });
  expect(restoreStep(target.destination)).toBeUndefined();
});
