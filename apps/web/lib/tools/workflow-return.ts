import { useEffectEvent, useLayoutEffect } from "react";
import type { CsvSelection } from "@/hooks/use-csv-columns";
import type { ToolHandoff } from "./tool-handoff";

export interface WorkflowInput extends ToolHandoff {
  columns?: CsvSelection;
  interactive?: boolean;
}

export interface WorkflowStep extends WorkflowInput {
  entryId: string;
}

const lifetime = 5 * 60_000;
const capacity = 8;
const steps = new Map<
  string,
  {
    value: WorkflowInput;
    until: number;
    timer: ReturnType<typeof setTimeout>;
  }
>();

function forget(key: string): void {
  clearTimeout(steps.get(key)?.timer);
  steps.delete(key);
}

function clear(): void {
  for (const key of steps.keys()) forget(key);
}

function remember(key: string, value: WorkflowInput): void {
  forget(key);
  if (!value.input) return;
  // Only explicit transitions need a return path. Bound the tab's memory
  // and drop the whole chain when the document leaves the page.
  if (!steps.size) window.addEventListener("pagehide", clear, { once: true });
  while (steps.size >= capacity) forget(steps.keys().next().value!);
  steps.set(key, {
    value,
    until: Date.now() + lifetime,
    timer: setTimeout(() => forget(key), lifetime),
  });
}

function marker(state: unknown): string | undefined {
  const key = (state as { toolStep?: unknown } | null)?.toolStep;
  return typeof key === "string" ? key : undefined;
}

// Deliberately write only an opaque marker. Never place inputs in URLs,
// history.state, analytics, or web storage.
export function markStep(fresh = false): string | undefined {
  try {
    const state: unknown = window.history.state;
    if (state !== null && (typeof state !== "object" || Array.isArray(state)))
      return;
    const key = fresh ? undefined : marker(state);
    if (key) return key;
    const next = crypto.randomUUID();
    window.history.replaceState({ ...state, toolStep: next }, "");
    return next;
  } catch {
    // If this browser doesn't allow history edits the transfer still works.
    return undefined;
  }
}

export function rememberSource(value: WorkflowInput): boolean {
  const key = markStep();
  if (!key) return false;
  remember(key, value);
  return true;
}

export function rememberOnTraversal(
  key: string,
  incoming: unknown,
  value: WorkflowInput
): void {
  const next = marker(incoming);
  // Full-screen and same-page anchors can create extra history entries.
  if (!next || key === next) return;
  const incomingStep = steps.get(next);
  if (!incomingStep || Date.now() >= incomingStep.until) return;
  remember(key, value);
}

export function restoreStep(destination: string): WorkflowStep | undefined {
  const key = marker(window.history.state);
  if (!key) return;
  const saved = steps.get(key);
  if (!saved || saved.value.destination !== destination) return;
  forget(key);
  if (Date.now() >= saved.until) return;
  return { ...saved.value, entryId: key };
}

// Capture the latest edits when leaving a linked tool. A router can remove a
// popstate listener while handling that very event. Layout cleanup runs before
// the arriving tool takes its saved input in its initialization effect.
export function useWorkflowReturn(
  entry: string | undefined,
  snapshot: () => WorkflowInput
): void {
  const save = useEffectEvent((id: string) =>
    rememberOnTraversal(id, window.history.state, snapshot())
  );
  useLayoutEffect(() => {
    if (!entry) return;
    return () => save(entry);
  }, [entry]);
}
