"use client";

import { useState } from "react";
import { ArrowUpRight, Clock, Search, X } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { ToolIcon } from "@/components/shared/tool-icon";
import { useHydrated } from "@/hooks/use-hydrated";
import { Link } from "@/i18n/navigation";
import type { BlogPost } from "@/lib/blog";

type Guide = Omit<BlogPost, "content">;

export function BlogPostsGrid({
  posts,
}: {
  posts: Guide[];
}): React.ReactElement {
  const t = useTranslations("blog.page");
  const nav = useTranslations("blog.navigation");
  const actions = useTranslations("common.actions");
  const ready = useHydrated();
  const format = useFormatter();
  const [query, setQuery] = useState("");
  const terms = query.trim().toLowerCase().split(/\s+/);
  const filtered = posts.filter((post) => {
    const keywords = [
      post.title,
      post.description,
      post.category,
      ...post.ctaTools.map((tool) => tool.name),
    ]
      .join(" ")
      .toLowerCase();
    return terms.every((term) => keywords.includes(term));
  });
  const clear = (): void => {
    setQuery("");
    document.getElementById("guide-search")?.focus();
  };
  return (
    <div>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-4">
        <div
          className="surface focus-within:border-primary/60 focus-within:ring-primary/15 flex h-12 w-full items-center gap-2.5 px-3.5 focus-within:ring-4 sm:max-w-md"
          role="search"
        >
          <Search aria-hidden="true" className="text-primary size-4.5" />
          <input
            type="search"
            id="guide-search"
            aria-label={nav("filter")}
            placeholder={nav("filter")}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            disabled={!ready}
            autoComplete="off"
            className="placeholder:text-muted-foreground min-w-0 flex-1 bg-transparent text-base outline-none sm:text-sm [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={clear}
              className="hover:text-primary -mr-2 grid size-11 place-items-center"
              aria-label={actions("clear")}
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          )}
        </div>
        <p
          role="status"
          className="text-muted-foreground hidden text-[13px] font-medium sm:block"
        >
          {t("allArticles")}{" "}
          <span className="ml-1 font-mono">
            {filtered.length} / {posts.length}
          </span>
        </p>
      </div>
      <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
        {filtered.map((post) => {
          const titleId = "guide-" + post.slug;
          const tool = post.ctaTools[0];
          return (
            <article key={post.slug} className="min-w-0">
              <Link
                href={"/blog/" + post.slug}
                prefetch={false}
                aria-labelledby={titleId}
                className="group surface tool-link flex h-full flex-col p-4 sm:p-5"
              >
                <div className="mb-4 flex items-center gap-2.5">
                  <ToolIcon
                    id={tool?.href.replace("/tools/", "") ?? "reference"}
                    className="size-9 [&>svg]:size-[18px]"
                  />
                  <span className="text-muted-foreground text-[13px] font-medium">
                    {post.category}
                  </span>
                  <ArrowUpRight
                    className="text-muted-foreground group-hover:text-primary ml-auto size-4"
                    aria-hidden="true"
                  />
                </div>
                <h2
                  id={titleId}
                  className="group-hover:text-primary text-lg leading-[1.38] font-[620] tracking-[-.025em] wrap-anywhere"
                >
                  {post.title}
                </h2>
                <p className="text-muted-foreground mt-2 mb-5 text-sm leading-relaxed wrap-anywhere">
                  {post.description}
                </p>
                <div className="text-muted-foreground mt-auto flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t pt-3.5 text-xs">
                  <time dateTime={post.publishedAt}>
                    {format.dateTime(new Date(post.publishedAt), {
                      year: "numeric",
                      month: "short",
                      day: "numeric",
                      timeZone: "UTC",
                    })}
                  </time>
                  <span className="flex items-center gap-1.5">
                    <Clock aria-hidden="true" className="size-3.5" />
                    {t("minRead", { count: post.readingTimeMinutes })}
                  </span>
                </div>
              </Link>
            </article>
          );
        })}
      </div>
      {!filtered.length && (
        <div
          role="status"
          className="surface grid justify-items-center gap-2 px-4 py-12 text-sm"
        >
          <p>{nav("noResults")}</p>
          <button
            type="button"
            className="text-primary min-h-11 font-medium hover:underline"
            onClick={clear}
          >
            {t("allArticles")}
          </button>
        </div>
      )}
    </div>
  );
}
