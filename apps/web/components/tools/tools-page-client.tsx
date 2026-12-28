"use client";

import { toolForCard } from "@/lib/tools/unit-navigation";
import { useSearchParams } from "next/navigation";
import { Suspense, useDeferredValue, useMemo, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { searchTools } from "@/lib/tool-search";
import { PopularTools } from "@/components/tools/popular-tools";
import { RecentlyUsedTools } from "@/components/tools/recently-used-tools";
import { BrowseCategories } from "@/components/tools/browse-categories";
import { SearchResultsClient } from "@/components/tools/search-results-client";
import type { ToolTierValue } from "@utils-live/tools/constants";

interface ToolData {
  keywords: string[];
  id: string;
  name: string;
  description: string;
  category: string;
  icon: string;
  tier: ToolTierValue;
}

interface CategorySummary {
  id: string;
  name: string;
  description: string;
  icon: string;
  toolCount: number;
  href: string;
  group?: string;
}

interface ToolsPageClientProps {
  tools: ToolData[];
  categories: CategorySummary[];
  categoryNames: Record<string, string>;
}

function ToolsPageContent({
  tools,
  categories,
  categoryNames,
}: ToolsPageClientProps): React.ReactElement {
  const t = useTranslations("tools.search");
  const linkedQuery = useSearchParams().get("q");
  const [draft, setDraft] = useState<string | null>(null);
  const [previousLink, setPreviousLink] = useState(linkedQuery);
  // A new incoming link overrides a local draft. Removing the old link below
  // must not overwrite keystrokes while the router processes replaceState.
  if (previousLink !== linkedQuery) {
    setPreviousLink(linkedQuery);
    if (linkedQuery !== null) setDraft(null);
  }
  const query = draft ?? linkedQuery ?? "";
  const input = useRef<HTMLInputElement>(null);
  const searchQuery = useDeferredValue(query.trim());

  function editSearch(value: string): void {
    setDraft(value);
    // Honor incoming search links. Keep edits local and remove the stale query
    // so it doesn't return on refresh or get sent with later requests.
    if (linkedQuery !== null && draft === null) {
      const url = new URL(window.location.href);
      url.searchParams.delete("q");
      window.history.replaceState(null, "", url);
    }
  }

  function clearSearch(): void {
    editSearch("");
    input.current?.focus();
  }

  const results = useMemo(
    () =>
      searchQuery
        ? searchTools(tools, searchQuery, { limit: tools.length }).map(
            toolForCard
          )
        : [],
    [tools, searchQuery]
  );

  return (
    <>
      <div role="search" className="relative">
        <Search
          aria-hidden="true"
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2"
        />
        <Input
          ref={input}
          type="search"
          autoComplete="off"
          spellCheck={false}
          aria-label={t("directoryField")}
          placeholder={t("directoryHint")}
          value={query}
          onChange={(event) => editSearch(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape" && !event.nativeEvent.isComposing) {
              clearSearch();
            }
          }}
          className="bg-card focus-visible:ring-ring shadow-panel h-12 rounded-xl pr-12 pl-12 text-base [&::-webkit-search-cancel-button]:hidden"
        />
        {query && (
          <button
            type="button"
            aria-label={t("clearSearch")}
            onClick={clearSearch}
            className="text-muted-foreground hover:bg-muted hover:text-foreground absolute top-0.5 right-0.5 grid size-11 place-items-center rounded-lg"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        )}
        <span role="status" className="sr-only">
          {searchQuery ? t("resultsFound", { count: results.length }) : ""}
        </span>
      </div>
      <div className="col-span-full flex flex-col gap-8">
        {searchQuery ? (
          <SearchResultsClient
            key={searchQuery}
            results={results}
            query={searchQuery}
            categoryNames={categoryNames}
            onClear={clearSearch}
          />
        ) : (
          <>
            <RecentlyUsedTools tools={tools} maxItems={6} />
            <PopularTools tools={tools} />
            <BrowseCategories categories={categories} />
          </>
        )}
      </div>
    </>
  );
}

export function ToolsPageClient(
  props: ToolsPageClientProps
): React.ReactElement {
  const t = useTranslations("tools.browse");
  // The search query is only available in the browser. Keep the directory
  // navigable in the static export before the search controls are ready.
  return (
    <Suspense
      fallback={
        <nav className="col-span-full" aria-label={t("browseByCategory")}>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {props.categories.map(({ id, href, name }) => (
              <li key={id}>
                <Link
                  href={href}
                  prefetch={false}
                  className="hover:bg-muted block rounded-lg border p-3"
                >
                  {name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      }
    >
      <ToolsPageContent {...props} />
    </Suspense>
  );
}
