"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useKeyboard } from "@/components/providers/keyboard-provider";
import { SearchCommand } from "@/components/search/search-command";
import type { SearchIndex } from "@/lib/search-data";

export function GlobalSearch({
  locale,
}: {
  locale: string;
}): React.ReactElement | null {
  const { isSearchOpen, setSearchOpen } = useKeyboard();
  const [index, setIndex] = useState<SearchIndex | "loading" | "error">(
    "loading"
  );
  const requested = useRef(false);

  const loadIndex = useCallback(() => {
    if (requested.current) return;
    requested.current = true;
    void fetch(`/${locale}/search-index.json`)
      .then(async (response) => {
        if (!response.ok) throw new Error("Search index unavailable");
        const data = (await response.json()) as SearchIndex;
        if (!Array.isArray(data?.tools) || !Array.isArray(data?.categories)) {
          throw new Error("Invalid search index");
        }
        setIndex(data);
      })
      .catch(() => {
        requested.current = false;
        setIndex("error");
      });
  }, [locale]);

  useEffect(() => {
    if (isSearchOpen && index === "loading") loadIndex();
  }, [isSearchOpen, index, loadIndex]);

  if (!isSearchOpen) return null;
  return (
    <SearchCommand
      index={index}
      onRetry={() => setIndex("loading")}
      open={isSearchOpen}
      onOpenChange={setSearchOpen}
    />
  );
}
