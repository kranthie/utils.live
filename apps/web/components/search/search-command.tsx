"use client";

import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import { useRouter } from "@/i18n/navigation";
import { ArrowRight, Pin, CornerDownLeft } from "lucide-react";
import { useTranslations } from "next-intl";
import { ToolIcon } from "@/components/shared/tool-icon";
import { FreshSearchLink } from "./fresh-search-link";
import { usePinnedTools } from "@/hooks/use-pinned-tools";
import {
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { useDebounce } from "@/hooks/use-debounce";
import { useRecentTools } from "@/hooks/use-recent-tools";
import { reportPaletteOutcome } from "@/lib/search-outcome";
import { toolIntro } from "@/lib/tools/tool-intro";
import { openUnitQuery, type UnitQuery } from "@/lib/tools/unit-navigation";
import type { IndexState, ReadySearchIndex } from "@/hooks/use-search-index";
import type { SearchIndex } from "@/lib/search-data";

type Tool = SearchIndex["tools"][number];
type Category = SearchIndex["categories"][number];
const EMPTY_INDEX: SearchIndex = { tools: [], categories: [] };

interface SearchCommandProps {
  index: IndexState;
  onRetry: () => void;
  /**
   * Whether the dialog is open
   */
  open: boolean;
  /**
   * Callback when open state changes
   */
  onOpenChange: (open: boolean) => void;
  /**
   * Callback when a tool is selected
   */
  onSelect?: (tool: Tool) => void;
  /**
   * Callback when a category is selected
   */
  onCategorySelect?: (category: Category) => void;
}

const POPULAR_TOOL_IDS = [
  "json/formatter",
  "encoding/base64-encode",
  "diagram/qr-code-generator",
  "diagram/mermaid-editor",
  "jwt/jwt-decoder",
  "crypto/sha256-hash",
  "color/hex-to-rgb",
  "text/case-converter",
  "regex/regex-tester",
  "datetime/unix-timestamp",
  "encoding/url-encode",
  "identifiers/uuid-v4-generator",
];

export function SearchCommand({
  index,
  onRetry,
  open,
  onOpenChange,
  onSelect,
  onCategorySelect,
}: SearchCommandProps): React.ReactElement {
  const router = useRouter();
  const t = useTranslations("tools.search");
  const actions = useTranslations("common.actions");
  const home = useTranslations("home.hero");
  const { pinnedIds } = usePinnedTools();
  const input = useRef<HTMLInputElement>(null);
  const ready = typeof index !== "string";
  const { tools, categories } = ready ? index : EMPTY_INDEX;
  const [query, setQuery] = useState("");
  const searchTerm = query.trim();
  const debouncedQuery = useDebounce(searchTerm, 150);
  const hasCurrentResults = Boolean(
    ready && debouncedQuery && debouncedQuery === searchTerm
  );
  const {
    recentIds,
    clearRecentTools,
    canRemember,
    rememberRecentTools,
    setRememberRecentTools,
  } = useRecentTools();

  // One mounted palette is one search session. An early dismissal can precede
  // the debounced results, so classify the actual final input when it closes.
  const finalQuery = useRef("");
  const loadedTools = useRef<ReadySearchIndex | null>(null);
  useEffect(() => {
    loadedTools.current = ready ? index : null;
  }, [ready, index]);
  useEffect(
    () => () => {
      if (finalQuery.current && loadedTools.current) {
        reportPaletteOutcome(
          loadedTools.current.search(
            loadedTools.current.tools,
            finalQuery.current,
            { limit: 1 }
          ).length > 0
        );
      }
    },
    []
  );

  const searchResults = useMemo(() => {
    if (!hasCurrentResults || typeof index === "string") return [];
    return index.search(tools, debouncedQuery, { limit: 10 });
  }, [index, tools, debouncedQuery, hasCurrentResults]);

  const { recent, pinned, popular } = useMemo(() => {
    // Resolve local IDs against the public catalog. A frequent tool can be
    // pinned, recently visited and popular but should appear only once.
    const available = new Map(tools.map((tool) => [tool.id, tool]));
    function take(ids: readonly string[], limit = Infinity): Tool[] {
      const items: Tool[] = [];
      for (const id of ids) {
        const item = available.get(id);
        if (!item) continue;
        items.push(item);
        available.delete(id);
        if (items.length === limit) break;
      }
      return items;
    }
    return {
      recent: take(recentIds, 5),
      pinned: take(pinnedIds),
      popular: take(POPULAR_TOOL_IDS),
    };
  }, [recentIds, pinnedIds, tools]);

  const handleToolSelect = useCallback(
    (tool: Tool, conversion?: UnitQuery): void => {
      onSelect?.(tool);
      if (conversion) openUnitQuery(conversion, (path) => router.push(path));
      else router.push(`/tools/${tool.id}`);
      onOpenChange(false);
    },
    [router, onOpenChange, onSelect]
  );

  const handleCategorySelect = useCallback(
    (category: Category): void => {
      onCategorySelect?.(category);
      router.push(`/tools/${category.id}`);
      onOpenChange(false);
    },
    [router, onOpenChange, onCategorySelect]
  );

  return (
    <CommandDialog
      open={open}
      shouldFilter={false}
      onOpenChange={onOpenChange}
      dialogTitle={t("dialogTitle")}
      dialogDescription={t("dialogDescription")}
    >
      <CommandInput
        ref={input}
        className="pr-10 text-base sm:text-sm"
        placeholder={t("placeholder")}
        value={query}
        onValueChange={(value) => {
          finalQuery.current = value.trim();
          setQuery(value);
        }}
      />
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        {hasCurrentResults && searchResults.length === 0
          ? t("noResultsFound")
          : hasCurrentResults && searchResults.length > 0
            ? t("resultsFound", { count: searchResults.length })
            : ""}
      </span>
      {index === "error" && (
        <div
          className="space-y-2 py-6 text-center text-sm"
          onKeyDown={(event) => {
            // Let Enter activate the focused recovery control instead of a result.
            if (event.key === "Enter") event.stopPropagation();
          }}
        >
          <p role="alert">{t("indexUnavailable")}</p>
          <button
            type="button"
            className="text-primary min-h-11 px-3 underline"
            onClick={() => {
              input.current?.focus();
              onRetry();
            }}
          >
            {actions("retry")}
          </button>
          <FreshSearchLink />
        </div>
      )}
      {index === "loading" && (
        <div role="status" className="py-6 text-center text-sm">
          {t("loadingIndex")}
        </div>
      )}
      {hasCurrentResults && searchResults.length === 0 && (
        <div className="py-6 text-center text-sm">{t("noToolsFound")}</div>
      )}
      {/* Keep the combobox target mounted. Only expose the list when it has options. */}
      <CommandList
        hidden={!ready || (!!searchTerm && searchResults.length === 0)}
        className="max-h-[min(28rem,calc(100dvh-10rem))] scroll-py-2 pb-1"
      >
        {/* Search Results */}
        {searchResults.length > 0 && (
          <CommandGroup heading={t("searchResults")}>
            {searchResults.map((result) => (
              <CommandItem
                key={result.tool.id}
                value={result.tool.id}
                onSelect={(): void =>
                  handleToolSelect(result.tool, result.conversion)
                }
              >
                <ToolIcon id={result.tool.id} className="mr-1 size-9" />
                <div className="flex min-w-0 flex-1 flex-col">
                  <span className="min-w-0 font-medium wrap-anywhere">
                    {result.tool.name}
                  </span>
                  <span className="text-muted-foreground truncate text-xs">
                    {result.conversion ? (
                      <span className="text-primary font-mono font-semibold">
                        {result.conversion.label}
                      </span>
                    ) : (
                      toolIntro(result.tool.description)
                    )}
                  </span>
                </div>
                <CornerDownLeft
                  aria-hidden="true"
                  className="text-primary ml-2 hidden group-data-[selected=true]:block"
                />
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {/* Recent Tools (when no query) */}
        {!searchTerm && recent.length > 0 && (
          <CommandGroup heading={t("recent")}>
            {recent.map((tool) => (
              <CommandItem
                key={tool.id}
                value={tool.id}
                onSelect={(): void => handleToolSelect(tool)}
              >
                <ToolIcon id={tool.id} className="mr-1 size-8" />
                <span className="min-w-0 font-medium wrap-anywhere">
                  {tool.name}
                </span>
                <ArrowRight className="text-muted-foreground ml-auto h-4 w-4" />
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {!searchTerm && pinned.length > 0 && (
          <CommandGroup heading={home("quickAccess")}>
            {pinned.map((tool) => (
              <CommandItem
                key={tool.id}
                value={tool.id}
                onSelect={() => handleToolSelect(tool)}
              >
                <ToolIcon id={tool.id} className="mr-1 size-8" />
                <span className="min-w-0 flex-1 wrap-anywhere">
                  {tool.name}
                </span>
                <Pin
                  aria-hidden="true"
                  className="text-primary size-4 rotate-[32deg]"
                />
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {/* Popular Tools (when no query) */}
        {!searchTerm && popular.length > 0 && (
          <>
            {recent.length > 0 && <CommandSeparator />}
            <CommandGroup heading={t("popular")}>
              {popular.map((tool) => (
                <CommandItem
                  key={`popular-${tool.id}`}
                  value={`popular-${tool.id}`}
                  onSelect={(): void => handleToolSelect(tool)}
                >
                  <ToolIcon id={tool.id} className="mr-1 size-9" />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <span className="min-w-0 font-medium wrap-anywhere">
                      {tool.name}
                    </span>
                    <span className="text-muted-foreground truncate text-xs">
                      {toolIntro(tool.description)}
                    </span>
                  </div>
                  <CornerDownLeft
                    aria-hidden="true"
                    className="text-primary ml-2 hidden group-data-[selected=true]:block"
                  />
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}

        {/* Categories (when no query) */}
        {!searchTerm && categories.length > 0 && (
          <>
            <CommandSeparator />
            <CommandGroup heading={t("categories")}>
              {categories.map((category) => (
                <CommandItem
                  key={category.id}
                  value={`category-${category.id}`}
                  onSelect={(): void => handleCategorySelect(category)}
                >
                  <ToolIcon id={category.id} className="mr-1 size-8" />
                  <span>{category.name}</span>
                  <ArrowRight className="text-muted-foreground ml-auto h-4 w-4" />
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
      {!searchTerm && canRemember && (
        <div
          className="text-muted-foreground flex items-center justify-between gap-3 border-t px-3 text-xs"
          onKeyDown={(event) => {
            if (event.key === "Enter") event.stopPropagation();
          }}
        >
          <label className="flex min-h-11 cursor-pointer items-center gap-2">
            <input
              type="checkbox"
              className="accent-primary size-4 shrink-0"
              checked={rememberRecentTools}
              onChange={(event) => setRememberRecentTools(event.target.checked)}
            />
            {t("rememberRecent")}
          </label>
          {recentIds.length > 0 && (
            <button
              type="button"
              className="text-foreground min-h-11 min-w-11 shrink-0 font-medium hover:underline"
              aria-label={t("clearRecent")}
              onClick={() => {
                input.current?.focus();
                clearRecentTools();
              }}
            >
              {actions("clear")}
            </button>
          )}
        </div>
      )}
    </CommandDialog>
  );
}
