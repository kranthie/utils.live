"use client";

import { useState, useMemo } from "react";
import { ListFilter } from "lucide-react";
import { useTranslations } from "next-intl";
import { ToolCardMedium } from "./tool-card-medium";
import { Button } from "@/components/ui/button";
import type { ToolTierValue } from "@utils-live/tools/constants";

interface SearchToolData {
  id: string;
  name: string;
  description: string;
  category: string;
  tier: ToolTierValue;
  icon: string;
}

interface SearchResultsClientProps {
  results: SearchToolData[];
  query: string;
  categoryNames: Record<string, string>;
  onClear: () => void;
}

const INITIAL_COUNT = 24;

export function SearchResultsClient({
  results,
  query,
  categoryNames,
  onClear,
}: SearchResultsClientProps): React.ReactElement {
  const t = useTranslations("tools.browse");
  const [activeCategory, setActiveCategory] = useState("");
  const [expanded, setExpanded] = useState(false);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const tool of results) {
      counts.set(tool.category, (counts.get(tool.category) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([id, count]) => ({ id, name: categoryNames[id] ?? id, count }))
      .sort((a, b) => b.count - a.count);
  }, [results, categoryNames]);

  const filtered = activeCategory
    ? results.filter((tool) => tool.category === activeCategory)
    : results;

  function renderTools(tools: SearchToolData[]): React.ReactElement {
    return (
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {tools.map((tool) => (
          <ToolCardMedium key={tool.id} tool={tool} prefetch={false} />
        ))}
      </div>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2
          aria-live="polite"
          aria-atomic="true"
          className="line-clamp-2 text-lg font-semibold wrap-anywhere"
        >
          {activeCategory
            ? t("resultsForInCategory", {
                count: filtered.length,
                query,
                category: categoryNames[activeCategory] ?? activeCategory,
              })
            : t("resultsFor", { count: filtered.length, query })}
        </h2>
        {categories.length > 1 && (
          <div className="relative shrink-0">
            <ListFilter
              aria-hidden="true"
              className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            />
            <select
              className="bg-card h-11 w-full rounded-lg border pr-2 pl-9 text-sm sm:w-auto"
              aria-label={t("filterCategory")}
              value={activeCategory}
              onChange={(event) => {
                setActiveCategory(event.target.value);
                setExpanded(false);
              }}
            >
              <option value="">
                {t("allCategories")} ({results.length})
              </option>
              {categories.map(({ id, name, count }) => (
                <option key={id} value={id}>
                  {name} ({count})
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      {filtered.length === 0 ? (
        <div className="bg-card flex flex-col items-center gap-4 rounded-xl border px-4 py-8 text-center">
          <p className="text-muted-foreground">{t("noResultsForQuery")}</p>
          <Button type="button" onClick={onClear}>
            {t("resetSearch")}
          </Button>
        </div>
      ) : (
        <>
          {renderTools(filtered.slice(0, INITIAL_COUNT))}
          {filtered.length > INITIAL_COUNT && (
            <details
              open={expanded}
              onToggle={(event) => setExpanded(event.currentTarget.open)}
            >
              <summary className="hover:bg-muted min-h-11 cursor-pointer rounded-lg px-3 py-3 text-center font-medium">
                {expanded
                  ? t("showLess")
                  : t("showMore", { count: filtered.length - INITIAL_COUNT })}
              </summary>
              {expanded && renderTools(filtered.slice(INITIAL_COUNT))}
            </details>
          )}
        </>
      )}
    </section>
  );
}
