"use client";

import { useState, useMemo } from "react";
import { Link } from "@/i18n/navigation";
import { LayoutGrid } from "lucide-react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/input";
import { ToolIcon } from "@/components/shared/tool-icon";
import { cn } from "@/lib/utils";

interface CategoryData {
  id: string;
  name: string;
  description: string;
  icon: string;
  toolCount: number;
  href: string;
  group?: string;
}

interface BrowseCategoriesProps {
  categories: CategoryData[];
}

export function BrowseCategories({
  categories,
}: BrowseCategoriesProps): React.ReactElement {
  const t = useTranslations("tools.browse");
  const [search, setSearch] = useState("");
  const [activeGroup, setActiveGroup] = useState<string | null>(null);

  // Derive groups from categories
  const groups = useMemo(() => {
    const counts = new Map<string, number>();
    for (const cat of categories) {
      if (cat.group) {
        counts.set(cat.group, (counts.get(cat.group) ?? 0) + 1);
      }
    }
    return Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count);
  }, [categories]);

  // Filter categories by search + group
  const filtered = useMemo(() => {
    let result = categories;
    if (activeGroup) {
      result = result.filter((c) => c.group === activeGroup);
    }
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.description.toLowerCase().includes(q)
      );
    }
    return result;
  }, [categories, search, activeGroup]);

  const isFiltering = search || activeGroup;
  const hasGroups = groups.length > 0;

  return (
    <section id="categories" className="flex flex-col gap-4">
      <h2 className="section-title flex items-center gap-2">
        <LayoutGrid className="text-muted-foreground h-5 w-5" />
        {t("browseByCategory")}
      </h2>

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
          aria-label={t("searchCategories")}
          placeholder={t("searchCategories")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="shadow-panel h-11 rounded-xl pl-10"
        />
      </div>

      {/* Group filter chips */}
      {hasGroups && (
        <div className="flex flex-wrap gap-2">
          <button
            aria-pressed={!activeGroup}
            onClick={() => setActiveGroup(null)}
            className={cn(
              "inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[13px] font-medium transition-colors",
              !activeGroup
                ? "bg-accent border-primary/40 text-accent-foreground"
                : "bg-card text-muted-foreground hover:bg-muted"
            )}
          >
            {t("all")}
            <span
              className={cn(
                "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs",
                !activeGroup
                  ? "bg-primary/10 text-accent-foreground"
                  : "bg-background text-muted-foreground"
              )}
            >
              {categories.length}
            </span>
          </button>
          {groups.map((g) => (
            <button
              key={g.name}
              aria-pressed={activeGroup === g.name}
              onClick={() =>
                setActiveGroup(activeGroup === g.name ? null : g.name)
              }
              className={cn(
                "inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-[13px] font-medium transition-colors",
                activeGroup === g.name
                  ? "bg-accent border-primary/40 text-accent-foreground"
                  : "bg-card text-muted-foreground hover:bg-muted"
              )}
            >
              {g.name}
              <span
                className={cn(
                  "inline-flex h-5 min-w-5 items-center justify-center rounded-full px-1 text-xs",
                  activeGroup === g.name
                    ? "bg-primary/10 text-accent-foreground"
                    : "bg-background text-muted-foreground"
                )}
              >
                {g.count}
              </span>
            </button>
          ))}
        </div>
      )}

      {/* Results count when filtering */}
      {isFiltering && (
        <p role="status" className="text-muted-foreground text-sm">
          {t("categoriesFound", { count: filtered.length })}
        </p>
      )}

      {/* Category grid */}
      {filtered.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((category) => (
            <Link
              key={category.id}
              href={category.href}
              prefetch={false}
              className="surface tool-link group flex h-full flex-col p-4"
            >
              <div className="flex items-center gap-3">
                <ToolIcon id={category.id} />
                <div className="min-w-0">
                  <h3 className="group-hover:text-primary font-semibold">
                    {category.name}
                  </h3>
                  <p className="text-muted-foreground text-sm">
                    {t("tools", { count: category.toolCount })}
                  </p>
                </div>
              </div>
              <p className="text-muted-foreground mt-3 flex-1 text-sm wrap-anywhere">
                {category.description}
              </p>
            </Link>
          ))}
        </div>
      ) : (
        <div className="py-12 text-center">
          <p className="text-muted-foreground">
            {activeGroup ? t("noCategoriesFoundGroup") : t("noCategoriesFound")}
          </p>
        </div>
      )}
    </section>
  );
}
