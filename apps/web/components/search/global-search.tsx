"use client";

import { useKeyboard } from "@/components/providers/keyboard-provider";
import { SearchCommand } from "@/components/search/search-command";
import { useSearchIndex } from "@/hooks/use-search-index";

export function GlobalSearch(): React.ReactElement | null {
  const { isSearchOpen, setSearchOpen } = useKeyboard();
  const { index, retry } = useSearchIndex(isSearchOpen);

  if (!isSearchOpen) return null;
  return (
    <SearchCommand
      index={index}
      onRetry={retry}
      open={isSearchOpen}
      onOpenChange={setSearchOpen}
    />
  );
}
