"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useLocale } from "next-intl";
import { isSearchIndex } from "@/lib/search-index-response";
import type { searchTools } from "@/lib/tool-search";
import type { SearchIndex } from "@/lib/search-data";

export type ReadySearchIndex = SearchIndex & {
  search: typeof searchTools;
};
export type IndexState = ReadySearchIndex | "loading" | "error";

// The homepage and command palette can request the same locale concurrently.
// Keep only the public catalog in memory. Search terms stay with their inputs.
const catalogs = new Map<string, IndexState>();
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function publish(locale: string, state: IndexState): void {
  catalogs.set(locale, state);
  listeners.forEach((listener) => listener());
}

// Do not leave the search box waiting indefinitely for an edge response.
// The fallback is loaded only on failure and only for a matching language.
async function requestIndex(locale: string): Promise<SearchIndex | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const response = await fetch("/" + locale + "/search-index.json", {
      signal: controller.signal,
      mode: "same-origin",
      credentials: "omit",
      referrerPolicy: "no-referrer",
    });
    if (!response.ok) return null;
    const data: unknown = await response.json();
    return isSearchIndex(data) ? data : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function read(locale: string): Promise<ReadySearchIndex> {
  const [index, { searchTools: search }] = await Promise.all([
    requestIndex(locale),
    import("@/lib/tool-search"),
  ]);
  if (index) return { ...index, search };
  if (locale !== "en") throw new Error("Search index unavailable");
  const { englishSearchFallback } = await import("@/lib/search-fallback");
  return { ...englishSearchFallback, search };
}

async function load(locale: string, retry = false): Promise<void> {
  const state = catalogs.get(locale);
  if (state !== undefined && !(retry && state === "error")) return;

  publish(locale, "loading");
  // A script request can also stall. Publish only the winning attempt so
  // a late response cannot overwrite a later retry or change the selection.
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<"error">((resolve) => {
    timer = setTimeout(() => resolve("error"), 12000);
  });
  try {
    publish(locale, await Promise.race([read(locale), deadline]));
  } catch {
    publish(locale, "error");
  } finally {
    clearTimeout(timer);
  }
}

export function useSearchIndex(enabled: boolean): {
  index: IndexState;
  retry: () => void;
} {
  const locale = useLocale();
  const index = useSyncExternalStore<IndexState>(
    subscribe,
    () => catalogs.get(locale) ?? "loading",
    () => "loading"
  );

  useEffect(() => {
    if (enabled) void load(locale);
  }, [enabled, locale]);

  return { index, retry: () => void load(locale, true) };
}
