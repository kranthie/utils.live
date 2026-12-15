"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";

const key = "utils.live:recent-tools";
const pausedKey = "utils.live:recent-tools-paused";
const changed = "utils-live:recent-tools-changed";
const limit = 10;

function subscribe(update: () => void): () => void {
  window.addEventListener(changed, update);
  window.addEventListener("storage", update);
  return () => {
    window.removeEventListener(changed, update);
    window.removeEventListener("storage", update);
  };
}

// Return a primitive snapshot so React sees the same value until a write.
function snapshot(): string | false | null {
  try {
    if (localStorage.getItem(pausedKey) === "true") return false;
    return localStorage.getItem(key) ?? "[]";
  } catch {
    return null;
  }
}

function validId(id: unknown): id is string {
  return (
    typeof id === "string" &&
    id.length <= 100 &&
    /^[a-z0-9-]+\/[a-z0-9-]+$/.test(id)
  );
}

// Callers resolve these IDs against the catalog before rendering links.
function parseIds(raw: string | false | null): readonly string[] {
  if (!raw || raw.length > 2048) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed)
      ? [...new Set(parsed.filter(validId))].slice(0, limit)
      : [];
  } catch {
    return [];
  }
}

function write(change: () => void): void {
  try {
    change();
  } catch {
    // Storage may be disabled or full. The tool must remain usable.
  }
  // The browser's storage event only reaches other documents.
  window.dispatchEvent(new Event(changed));
}

function clearRecentTools(): void {
  write(() => localStorage.removeItem(key));
}

function setRememberRecentTools(remember: boolean): void {
  write(() => {
    if (remember) localStorage.removeItem(pausedKey);
    else {
      localStorage.removeItem(key);
      localStorage.setItem(pausedKey, "true");
    }
  });
}

/** Record a real, mounted tool page. Never record searches, inputs or URLs. */
export function useRecordRecentTool(id: string): void {
  useEffect(() => {
    const raw = snapshot();
    if (raw === null || raw === false || !validId(id)) return;
    const next = [id, ...parseIds(raw).filter((item) => item !== id)];
    const value = JSON.stringify(next.slice(0, limit));
    if (raw !== value) write(() => localStorage.setItem(key, value));
  }, [id]);
}

export function useRecentTools(): {
  recentIds: readonly string[];
  clearRecentTools: () => void;
  canRemember: boolean;
  rememberRecentTools: boolean;
  setRememberRecentTools: (remember: boolean) => void;
} {
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  const recentIds = useMemo(() => parseIds(raw), [raw]);
  return {
    recentIds,
    clearRecentTools,
    canRemember: raw !== null,
    rememberRecentTools: raw !== false,
    setRememberRecentTools,
  };
}
