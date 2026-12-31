"use client";

import { toolForCard } from "@/lib/tools/unit-navigation";
import { useMemo, useState } from "react";
import {
  ArrowRight,
  ChevronDown,
  LayoutGrid,
  List,
  Plus,
  SlidersHorizontal,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { FreshSearchLink } from "@/components/search/fresh-search-link";
import { DEFAULT_PINNED_IDS, usePinnedTools } from "@/hooks/use-pinned-tools";
import { useRecentTools } from "@/hooks/use-recent-tools";
import { useHydrated } from "@/hooks/use-hydrated";
import { useSearchIndex } from "@/hooks/use-search-index";
import { cn } from "@/lib/utils";
import { HeroSection, CommonTasks } from "./hero-section";
import { handleHomeToolKeyDown } from "./home-search";
import {
  HomeTool,
  QuickAccess,
  type HomeCategory,
  type Shortcut,
} from "./quick-access";
import "@/styles/toolbox.css";

const batchSize = 12;
interface ToolboxProps {
  shortcuts: Shortcut[];
  categories: HomeCategory[];
  count: number;
}

export function HomeToolbox({
  shortcuts,
  categories,
  count,
}: ToolboxProps): React.ReactElement {
  // Until React attaches handlers, the browser can accept a search or a
  // selection that would immediately be overwritten. Links still work in HTML.
  const interactive = useHydrated();
  const t = useTranslations("home.hero");
  const browse = useTranslations("tools.browse");
  const search = useTranslations("tools.search");
  const actions = useTranslations("common.actions");
  const [query, setQuery] = useState("");
  const term = query.trim();
  const [category, setCategory] = useState("");
  const [limit, setLimit] = useState(batchSize);
  const [list, setList] = useState(false);
  const { pinnedIds } = usePinnedTools();
  const { recentIds } = useRecentTools();
  const groups = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );
  const initial = useMemo(
    () => new Map(shortcuts.map((tool) => [tool.id, tool])),
    [shortcuts]
  );
  const needsSaved = [...pinnedIds, ...recentIds].some(
    (id) => !initial.has(id)
  );
  const browsing = !!term || !!category || limit > batchSize;
  const { index, retry } = useSearchIndex(browsing || needsSaved);
  const directory = useMemo(
    () =>
      typeof index === "string"
        ? initial
        : new Map(index.tools.map((tool) => [tool.id, tool])),
    [initial, index]
  );
  // Never build links from stored values. Resolve IDs against the public registry.
  function resolve(ids: readonly string[]): Shortcut[] {
    return ids
      .map((id) => directory.get(id))
      .filter((tool): tool is Shortcut => !!tool);
  }
  const matches = useMemo(() => {
    if (!browsing || typeof index === "string") return [];
    if (term)
      return index
        .search(index.tools, term, {
          category: category || undefined,
          limit: index.tools.length,
        })
        .map(toolForCard);
    if (category)
      return index.tools.filter((tool) => tool.category === category);
    return index.tools.filter((tool) => !initial.has(tool.id));
  }, [browsing, index, term, category, initial]);
  const filtered = !!term || !!category;
  // Keep Explore in a stable order when a tool gets pinned. The pin button
  // must retain keyboard focus and let the user undo the action in place.
  const featured = shortcuts.filter(
    (tool) => !DEFAULT_PINNED_IDS.includes(tool.id)
  );
  const all = filtered
    ? matches
    : [...featured, ...resolve(DEFAULT_PINNED_IDS), ...matches];
  const results = all.slice(0, limit);
  const more = filtered ? all.length > limit : count > limit;
  const waiting = (browsing || needsSaved) && index === "loading";
  const failed = (browsing || needsSaved) && index === "error";
  return (
    <fieldset className="home-toolbox min-w-0" disabled={!interactive}>
      <HeroSection
        toolCountLabel={String(count)}
        query={query}
        loading={index === "loading"}
        onQueryChange={(value) => {
          setQuery(value);
          setCategory("");
          setLimit(batchSize);
        }}
      />
      <div
        className={cn(
          "site-width grid min-w-0 grid-cols-1 gap-5 py-5 sm:py-8 lg:gap-10 lg:py-10 xl:gap-12",
          !term && "lg:grid-cols-[minmax(240px,23%)_minmax(0,1fr)]"
        )}
      >
        {!term && (
          <div className="min-w-0 lg:border-r lg:pr-7 xl:pr-9">
            <QuickAccess
              categories={groups}
              tools={resolve(pinnedIds)}
              hasHistory={recentIds.length > 0}
              recent={resolve(
                recentIds.filter((id) => !pinnedIds.includes(id))
              ).slice(0, 3)}
            />
            <CommonTasks />
          </div>
        )}
        <section aria-labelledby="home-explore" className="min-w-0">
          <div className="mb-3 flex min-h-10 flex-wrap items-center gap-x-3 gap-y-2">
            <h2 id="home-explore" className="section-title mr-auto">
              {term ? search("searchResults") : t("explore")}
              {filtered && typeof index !== "string" && (
                <span
                  aria-hidden="true"
                  className="text-muted-foreground ml-2 font-mono text-sm tracking-normal"
                >
                  {all.length}
                </span>
              )}
            </h2>
            <label className="bg-card hover:border-primary/60 focus-within:ring-ring relative flex min-h-11 max-w-full items-center gap-2 rounded-lg border px-2.5 text-[13px] font-medium focus-within:ring-2 md:min-h-9">
              <SlidersHorizontal
                className="hidden size-4 sm:block"
                aria-hidden="true"
              />
              <span className="max-w-[38vw] truncate md:max-w-60">
                {groups.get(category)?.name ?? t("allCategories")}
              </span>
              <ChevronDown className="size-4" aria-hidden="true" />
              <select
                className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                aria-label={search("categories")}
                value={category}
                onChange={(event) => {
                  setCategory(event.target.value);
                  setLimit(batchSize);
                }}
              >
                <option value="">{t("allCategories")}</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="bg-muted hidden gap-0.5 rounded-lg border p-[3px] sm:flex">
              {([false, true] as const).map((asList) => {
                const Icon = asList ? List : LayoutGrid;
                const label = t(asList ? "listView" : "gridView");
                return (
                  <button
                    key={String(asList)}
                    type="button"
                    title={label}
                    aria-label={label}
                    aria-pressed={list === asList}
                    className="text-muted-foreground aria-pressed:bg-card aria-pressed:text-foreground hover:text-primary grid h-7 w-9 cursor-pointer place-items-center rounded-md aria-pressed:shadow-sm"
                    onClick={() => setList(asList)}
                  >
                    <Icon className="size-4" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          </div>
          <div
            id="home-tool-results"
            onKeyDown={handleHomeToolKeyDown}
            aria-busy={waiting}
          >
            <div
              className={cn(
                "grid gap-2.5 sm:gap-3",
                list ? "home-list gap-0 sm:gap-0" : "sm:grid-cols-2",
                term && !list && "lg:grid-cols-3"
              )}
            >
              {results.map((tool) => (
                <HomeTool
                  key={tool.id}
                  tool={tool}
                  category={groups.get(tool.category)}
                />
              ))}
            </div>
            <div role="status" className="text-muted-foreground text-sm">
              {waiting && <p className="py-5">{search("loadingIndex")}</p>}
              {filtered &&
                !waiting &&
                !failed &&
                (all.length ? (
                  <span className="sr-only">
                    {search("resultsFound", { count: all.length })}
                  </span>
                ) : (
                  <div className="surface px-5 py-8 text-center">
                    <p className="text-foreground font-semibold">
                      {search("noToolsFound")}
                    </p>
                    <p className="mt-1">{browse("noResultsForQuery")}</p>
                  </div>
                ))}
            </div>
            {filtered && !waiting && !failed && all.length === 0 && (
              <div className="mt-3 flex flex-wrap justify-center gap-3">
                {category && (
                  <Button
                    variant="outline"
                    onClick={() => {
                      setCategory("");
                      setLimit(batchSize);
                      document.getElementById("home-search")?.focus();
                    }}
                  >
                    {browse("allCategories")}
                  </Button>
                )}
                <Button
                  variant="secondary"
                  onClick={() => {
                    setQuery("");
                    setCategory("");
                    setLimit(batchSize);
                    document.getElementById("home-search")?.focus();
                  }}
                >
                  {browse("resetSearch")}
                </Button>
              </div>
            )}
            {failed && (
              <div className="flex flex-wrap items-center gap-4 pt-5 text-sm">
                <span role="alert">{search("indexUnavailable")}</span>
                <Button
                  variant="outline"
                  onClick={() => {
                    if (term) document.getElementById("home-search")?.focus();
                    retry();
                  }}
                >
                  {actions("retry")}
                </Button>
                <FreshSearchLink />
              </div>
            )}
          </div>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-6 gap-y-3">
            {more && !failed && (
              <Button
                variant="outline"
                disabled={waiting}
                onClick={() => setLimit((n) => n + batchSize)}
              >
                <Plus aria-hidden="true" />
                {t("moreTools")}
              </Button>
            )}
            <Link
              href="/tools"
              prefetch={false}
              className="text-primary inline-flex min-h-11 items-center gap-2 text-sm font-medium hover:underline"
            >
              {t("browseAll", { count })}
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </div>
        </section>
      </div>
    </fieldset>
  );
}
