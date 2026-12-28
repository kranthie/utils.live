"use client";

import { toolForCard } from "@/lib/tools/unit-navigation";
import { useState, useMemo } from "react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { ToolCardMedium } from "./tool-card-medium";
import { searchTools } from "@/lib/tool-search";
import { cn } from "@/lib/utils";
import type { ToolTierValue } from "@utils-live/tools/constants";

interface ToolData {
  keywords: string[];
  id: string;
  name: string;
  description: string;
  category: string;
  tier: ToolTierValue;
  icon: string;
  href: string;
  subgroup?: string;
}

interface CategoryToolsClientProps {
  tools: ToolData[];
}

export function CategoryToolsClient({
  tools,
}: CategoryToolsClientProps): React.ReactElement {
  const t = useTranslations("tools.browse");
  const [search, setSearch] = useState("");
  const [activeSubgroup, setActiveSubgroup] = useState<string | null>(null);

  const subgroups = useMemo(() => {
    const groups = new Map<string, number>();
    for (const tool of tools) {
      if (tool.subgroup) {
        groups.set(tool.subgroup, (groups.get(tool.subgroup) ?? 0) + 1);
      }
    }
    return Array.from(groups.entries()).map(([name, count]) => ({
      name,
      count,
    }));
  }, [tools]);

  const filtered = useMemo(() => {
    let result = tools;
    if (activeSubgroup) {
      result = result.filter((t) => t.subgroup === activeSubgroup);
    }
    if (search.trim()) {
      return searchTools(result, search, { limit: result.length }).map(
        toolForCard
      );
    }
    return result;
  }, [tools, search, activeSubgroup]);

  const isFiltering = search || activeSubgroup;
  const hasSubgroups = subgroups.length > 0;

  return (
    <section className="flex flex-col gap-4">
      {/* Search */}
      <div className="relative">
        <svg
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2"
          xmlns="http://www.w3.org/2000/svg"
          fill="none"
          viewBox="0 0 24 24"
          strokeWidth={2}
          stroke="currentColor"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="m21 21-5.197-5.197m0 0A7.5 7.5 0 1 0 5.196 5.196a7.5 7.5 0 0 0 10.607 10.607Z"
          />
        </svg>
        <Input
          type="search"
          aria-label={t("searchToolsInCategory")}
          placeholder={t("searchToolsInCategory")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="shadow-panel h-12 rounded-xl pl-10"
        />
      </div>

      {/* Subgroup chips */}
      {hasSubgroups && (
        <div className="flex flex-wrap gap-2">
          <button
            aria-pressed={!activeSubgroup}
            onClick={() => setActiveSubgroup(null)}
            className={cn(
              "inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[13px] font-medium transition-colors",
              !activeSubgroup
                ? "bg-accent border-primary/40 text-accent-foreground"
                : "bg-card text-muted-foreground hover:bg-muted"
            )}
          >
            {t("all")}
            <span
              className={cn(
                "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs",
                !activeSubgroup
                  ? "bg-primary/10 text-accent-foreground"
                  : "bg-background text-muted-foreground"
              )}
            >
              {tools.length}
            </span>
          </button>
          {subgroups.map((sg) => (
            <button
              key={sg.name}
              aria-pressed={activeSubgroup === sg.name}
              onClick={() =>
                setActiveSubgroup(activeSubgroup === sg.name ? null : sg.name)
              }
              className={cn(
                "inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[13px] font-medium transition-colors",
                activeSubgroup === sg.name
                  ? "bg-accent border-primary/40 text-accent-foreground"
                  : "bg-card text-muted-foreground hover:bg-muted"
              )}
            >
              {sg.name}
              <span
                className={cn(
                  "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs",
                  activeSubgroup === sg.name
                    ? "bg-primary/10 text-accent-foreground"
                    : "bg-background text-muted-foreground"
                )}
              >
                {sg.count}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Results count when filtering */}
      {isFiltering && (
        <p role="status" className="text-muted-foreground text-sm">
          {t("toolsFound", { count: filtered.length })}
        </p>
      )}

      {/* Tool grid */}
      {filtered.length > 0 ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((tool) => (
            <ToolCardMedium key={tool.id} tool={tool} />
          ))}
        </div>
      ) : (
        <div className="py-12 text-center">
          <p className="text-muted-foreground">
            {activeSubgroup ? t("noToolsFoundSubgroup") : t("noToolsFound")}
          </p>
        </div>
      )}
    </section>
  );
}
