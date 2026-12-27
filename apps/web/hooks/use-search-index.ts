"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useLocale } from "next-intl";
import type { SearchIndex } from "@/lib/search-data";

type IndexState = SearchIndex | "loading" | "error";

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

async function load(locale: string, retry = false): Promise<void> {
  const state = catalogs.get(locale);
  if (state !== undefined && !(retry && state === "error")) return;

  publish(locale, "loading");
  try {
    const response = await fetch(`/${locale}/search-index.json`);
    if (locale === "en" && response.status === 403) {
      const { englishSearchFallback } = await import("@/lib/search-fallback");
      publish(locale, englishSearchFallback);
      return;
    }
    if (!response.ok) throw new Error("Search index unavailable");
    const data = (await response.json()) as SearchIndex;
    if (!Array.isArray(data?.tools) || !Array.isArray(data?.categories)) {
      throw new Error("Invalid search index");
    }
    publish(locale, data);
  } catch {
    publish(locale, "error");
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
