"use client";

import { useEffect, useRef, type KeyboardEvent } from "react";
import { useKeyboard } from "@/components/providers/keyboard-provider";
import { Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { KeyboardShortcut } from "@/components/shared/keyboard-shortcut";

const resultLinks = "#home-tool-results a[data-home-tool]";

function plainKey(event: KeyboardEvent): boolean {
  return !(
    event.nativeEvent.isComposing ||
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    event.shiftKey
  );
}

// Keep result links in the normal Tab sequence, including nearby pin buttons.
export function handleHomeToolKeyDown(event: KeyboardEvent<HTMLElement>): void {
  if (!plainKey(event) || !(event.target instanceof HTMLAnchorElement)) return;
  if (!["ArrowDown", "ArrowUp", "Escape"].includes(event.key)) return;
  const links = Array.from(
    document.querySelectorAll<HTMLAnchorElement>(resultLinks)
  );
  const index = links.indexOf(event.target);
  if (index < 0) return;
  event.preventDefault();
  const next =
    event.key === "Escape"
      ? undefined
      : links[index + (event.key === "ArrowDown" ? 1 : -1)];
  (next ?? document.getElementById("home-search"))?.focus();
}

interface HomeSearchProps {
  toolCountLabel: string;
  query: string;
  onQueryChange: (value: string) => void;
  loading: boolean;
}

export function HomeSearch({
  toolCountLabel,
  query,
  onQueryChange,
  loading,
}: HomeSearchProps): React.ReactElement {
  const t = useTranslations("home.hero");
  const header = useTranslations("header");
  const { setSearchOpen } = useKeyboard();
  const actions = useTranslations("common.actions");
  const input = useRef<HTMLInputElement>(null);
  const pendingEnter = useRef<string | null>(null);

  // A fast typist may submit while the initial catalog request is in flight.
  // Never navigate after they edit the query, leave the field or open a dialog.
  useEffect(() => {
    if (loading || pendingEnter.current === null) return;
    if (
      pendingEnter.current === query &&
      document.activeElement === input.current
    ) {
      document.querySelector<HTMLAnchorElement>(resultLinks)?.click();
    }
    pendingEnter.current = null;
  }, [loading, query]);

  function clear(): void {
    pendingEnter.current = null;
    onQueryChange("");
    input.current?.focus();
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
    if (!plainKey(event)) return;
    if (event.key === "Escape" && query) {
      event.preventDefault();
      clear();
      return;
    }
    if (!query.trim() || !["Enter", "ArrowDown", "ArrowUp"].includes(event.key))
      return;
    event.preventDefault();
    if (loading) {
      pendingEnter.current = event.key === "Enter" ? query : null;
      return;
    }

    const links = document.querySelectorAll<HTMLAnchorElement>(resultLinks);
    if (event.key === "Enter") links[0]?.click();
    else links[event.key === "ArrowUp" ? links.length - 1 : 0]?.focus();
  }

  return (
    <div
      role="search"
      className="home-search bg-card text-muted-foreground focus-within:border-ring mt-5 flex h-[52px] max-w-[610px] items-center gap-2.5 rounded-xl border px-3 sm:mt-6 md:h-[58px] md:gap-3.5 md:px-[18px]"
    >
      <label
        htmlFor="home-search"
        className="flex h-full min-w-0 flex-1 cursor-text items-center gap-2.5 md:gap-3.5"
      >
        <Search
          aria-hidden="true"
          className="text-primary size-5 shrink-0 md:size-[22px]"
        />
        <input
          ref={input}
          id="home-search"
          type="search"
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="search"
          aria-label={t("searchAriaLabel")}
          aria-controls="home-tool-results"
          placeholder={t("searchPlaceholder", { toolCountLabel })}
          value={query}
          onChange={(event) => {
            pendingEnter.current = null;
            onQueryChange(event.target.value);
          }}
          onBlur={() => {
            pendingEnter.current = null;
          }}
          onKeyDown={handleKeyDown}
          className="text-foreground placeholder:text-muted-foreground h-full min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-sm max-[360px]:placeholder:text-[13px] sm:placeholder:text-base [&::-webkit-search-cancel-button]:hidden"
        />
      </label>
      {query ? (
        <button
          type="button"
          aria-label={actions("clear")}
          onClick={clear}
          className="hover:text-foreground hover:bg-muted -mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-lg"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      ) : (
        <button
          type="button"
          className="hover:bg-muted hidden min-h-11 items-center rounded-md px-1 min-[960px]:flex"
          aria-label={header("searchAriaLabel")}
          aria-haspopup="dialog"
          onClick={() => setSearchOpen(true)}
        >
          <KeyboardShortcut keys={["meta", "k"]} size="default" />
        </button>
      )}
    </div>
  );
}
