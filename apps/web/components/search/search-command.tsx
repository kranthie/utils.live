"use client";

import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import { useRouter } from "@/i18n/navigation";
import { Search, Clock, Star, ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { LucideIcon } from "@/components/shared/lucide-icon";
import {
  CommandDialog,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
} from "@/components/ui/command";
import { useDebounce } from "@/hooks/use-debounce";
import { useLocalStorage } from "@/hooks/use-local-storage";
import { reportPaletteOutcome } from "@/lib/search-outcome";
import { searchTools } from "@/lib/tool-search";
import type { SearchIndex } from "@/lib/search-data";

type Tool = SearchIndex["tools"][number];
type Category = SearchIndex["categories"][number];
const EMPTY_INDEX: SearchIndex = { tools: [], categories: [] };

interface SearchCommandProps {
  index: SearchIndex | "loading" | "error";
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
  const input = useRef<HTMLInputElement>(null);
  const ready = typeof index !== "string";
  const { tools, categories } = ready ? index : EMPTY_INDEX;
  const [query, setQuery] = useState("");
  const searchTerm = query.trim();
  const debouncedQuery = useDebounce(searchTerm, 150);
  const hasCurrentResults = Boolean(
    ready && debouncedQuery && debouncedQuery === searchTerm
  );
  const [recentTools, setRecentTools] = useLocalStorage<string[]>(
    "utils.live:recent-tools",
    []
  );

  // One mounted palette is one search session. An early dismissal can precede
  // the debounced results, so classify the actual final input when it closes.
  const finalQuery = useRef("");
  const loadedTools = useRef<Tool[] | null>(null);
  useEffect(() => {
    loadedTools.current = ready ? tools : null;
  }, [ready, tools]);
  useEffect(
    () => () => {
      if (finalQuery.current && loadedTools.current) {
        reportPaletteOutcome(
          searchTools(loadedTools.current, finalQuery.current, { limit: 1 })
            .length > 0
        );
      }
    },
    []
  );

  const searchResults = useMemo(() => {
    if (!hasCurrentResults) return [];
    return searchTools(tools, debouncedQuery, { limit: 10 });
  }, [tools, debouncedQuery, hasCurrentResults]);

  const recentToolObjects = useMemo(() => {
    return recentTools
      .map((id) => tools.find((t) => t.id === id))
      .filter((t): t is Tool => t !== undefined)
      .slice(0, 5);
  }, [recentTools, tools]);

  const popularToolObjects = useMemo(() => {
    return POPULAR_TOOL_IDS.map((id) => tools.find((t) => t.id === id)).filter(
      (t): t is Tool => t !== undefined
    );
  }, [tools]);

  const handleToolSelect = useCallback(
    (tool: Tool): void => {
      // Add to recent tools
      setRecentTools((prev) => {
        const filtered = prev.filter((id) => id !== tool.id);
        return [tool.id, ...filtered].slice(0, 10);
      });

      onSelect?.(tool);
      router.push(`/tools/${tool.id}`);
      onOpenChange(false);
    },
    [router, onOpenChange, onSelect, setRecentTools]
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
      <CommandList>
        {index === "loading" && (
          <div role="status" className="py-6 text-center text-sm">
            {t("loadingIndex")}
          </div>
        )}
        {index === "error" && (
          <div className="space-y-2 py-6 text-center text-sm">
            <p role="alert">{t("indexUnavailable")}</p>
            <button
              type="button"
              className="text-primary min-h-11 px-3 underline"
              onKeyDown={(event) => {
                // Let the native button handle Enter before the palette selects a result.
                if (event.key === "Enter") event.stopPropagation();
              }}
              onClick={() => {
                input.current?.focus();
                onRetry();
              }}
            >
              {actions("retry")}
            </button>
          </div>
        )}
        {hasCurrentResults && searchResults.length === 0 && (
          <div className="py-6 text-center text-sm">{t("noToolsFound")}</div>
        )}

        {/* Search Results */}
        {searchResults.length > 0 && (
          <CommandGroup heading={t("searchResults")}>
            {searchResults.map((result) => (
              <CommandItem
                key={result.tool.id}
                value={result.tool.id}
                onSelect={(): void => handleToolSelect(result.tool)}
              >
                <Search className="text-muted-foreground mr-2 h-4 w-4" />
                <div className="flex flex-1 flex-col">
                  <span>{result.tool.name}</span>
                  <span className="text-muted-foreground truncate text-xs">
                    {result.tool.description}
                  </span>
                </div>
                <ArrowRight className="ml-2 h-4 w-4 opacity-50" />
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {/* Recent Tools (when no query) */}
        {!searchTerm && recentToolObjects.length > 0 && (
          <CommandGroup heading={t("recent")}>
            {recentToolObjects.map((tool) => (
              <CommandItem
                key={tool.id}
                value={tool.id}
                onSelect={(): void => handleToolSelect(tool)}
              >
                <Clock className="text-muted-foreground mr-2 h-4 w-4" />
                <span>{tool.name}</span>
                <ArrowRight className="ml-auto h-4 w-4 opacity-50" />
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        {/* Popular Tools (when no query) */}
        {!searchTerm && popularToolObjects.length > 0 && (
          <>
            {recentToolObjects.length > 0 && <CommandSeparator />}
            <CommandGroup heading={t("popular")}>
              {popularToolObjects.map((tool) => (
                <CommandItem
                  key={`popular-${tool.id}`}
                  value={`popular-${tool.id}`}
                  onSelect={(): void => handleToolSelect(tool)}
                >
                  <Star className="text-muted-foreground mr-2 h-4 w-4" />
                  <div className="flex flex-1 flex-col">
                    <span>{tool.name}</span>
                    <span className="text-muted-foreground truncate text-xs">
                      {tool.description}
                    </span>
                  </div>
                  <ArrowRight className="ml-2 h-4 w-4 opacity-50" />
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
                  <LucideIcon name={category.icon} className="mr-2 h-5 w-5" />
                  <span>{category.name}</span>
                  <ArrowRight className="ml-auto h-4 w-4 opacity-50" />
                </CommandItem>
              ))}
            </CommandGroup>
          </>
        )}
      </CommandList>
    </CommandDialog>
  );
}
