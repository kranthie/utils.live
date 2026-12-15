"use client";

import { useMemo, useSyncExternalStore } from "react";

export const DEFAULT_PINNED_IDS: readonly string[] = [
  "json/formatter",
  "math/prime-factorization",
  "datetime/unix-timestamp",
  "identifiers/uuid-v4-generator",
];

const key = "utils.live:pinned-tools";
const changed = "utils-live:pinned-tools-changed";
let tabOnly: string | undefined;

function subscribe(update: () => void): () => void {
  function onStorage(event: StorageEvent): void {
    // A null key means another tab cleared all site data.
    if (event.key !== key && event.key !== null) return;
    tabOnly = undefined;
    update();
  }
  window.addEventListener("storage", onStorage);
  window.addEventListener(changed, update);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(changed, update);
  };
}

function readSaved(): string | null | undefined {
  try {
    return localStorage.getItem(key);
  } catch {
    return undefined;
  }
}

function snapshot(): string | null {
  return tabOnly ?? readSaved() ?? null;
}

// Check the ID shape here. The UI resolves IDs against the catalog before
// rendering links, so opening a tool never requires the whole search index.
function validId(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.length <= 100 &&
    /^[a-z0-9]+(?:-[a-z0-9]+)*\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value)
  );
}

function parseIds(raw: string | null): readonly string[] {
  if (!raw) return DEFAULT_PINNED_IDS;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (Array.isArray(parsed)) return [...new Set(parsed.filter(validId))];
  } catch {
    // Ignore corrupt preferences. An explicitly saved [] is still respected.
  }
  return DEFAULT_PINNED_IDS;
}

function togglePin(id: string): void {
  if (!validId(id)) return;
  // Use the latest saved order even if React hasn't rendered the last click.
  const saved = readSaved();
  const ids = parseIds(tabOnly ?? saved ?? null);
  const next = ids.includes(id)
    ? ids.filter((item) => item !== id)
    : [...ids, id];
  tabOnly = JSON.stringify(next);
  if (saved !== undefined) {
    try {
      localStorage.setItem(key, tabOnly);
      tabOnly = undefined;
    } catch {
      // Keep pins usable in this tab if storage is blocked or full.
    }
  }
  window.dispatchEvent(new Event(changed));
}

export function usePinnedTools(): {
  pinnedIds: readonly string[];
  togglePin: (id: string) => void;
} {
  const raw = useSyncExternalStore(subscribe, snapshot, () => null);
  const pinnedIds = useMemo(() => parseIds(raw), [raw]);
  return { pinnedIds, togglePin };
}
