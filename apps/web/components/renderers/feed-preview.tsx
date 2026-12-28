"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  ChevronRight,
  FileCheck2,
  Rss,
  Search,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { isFeedGenerator, type FeedId } from "@/lib/tools/feed";
import { isRecord } from "@/lib/tools/form-schema";
import { startToolHandoff } from "@/lib/tools/tool-handoff";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LoadingSpinner } from "@/components/display/loading-spinner";
import { CodeSnippet } from "@/components/shared/code-snippet";
import { CopyButton } from "@/components/shared/copy-button";

function first(...values: unknown[]): string {
  for (const value of values)
    if (typeof value === "string" && value.trim()) return value;
  return "";
}

interface Row {
  index: number;
  raw: unknown;
  title: string;
  url: string;
  author: string;
  date: string;
  summary: string;
  keywords: string;
}
interface Feed {
  title: string;
  description: string;
  rows: Row[];
}

function readFeed(source: string): Feed | undefined {
  let feed: unknown;
  try {
    feed = JSON.parse(source);
  } catch {
    return;
  }
  if (!isRecord(feed)) return;
  const entries: unknown[] =
    [feed.items, feed.entries, feed.feeds].find(Array.isArray) ?? [];
  return {
    title: first(feed.title, feed.home_page_url, feed.link),
    description: first(feed.description, feed.subtitle),
    rows: entries.map((raw, index) => {
      const row = isRecord(raw) ? raw : {};
      const title = first(row.title, row.text, row.id, row.guid);
      const url = first(row.link, row.url, row.xmlUrl);
      const author = first(isRecord(row.author) ? row.author.name : row.author);
      const date = first(
        row.pubDate,
        row.published,
        row.updated,
        row.date_published
      );
      const body = first(
        row.summary,
        row.description,
        row.content_text,
        row.content,
        row.content_html
      );
      // Show a short plain-text summary. Full source stays available on expand.
      // Never mount markup or fetch article URLs, enclosures or tracking pixels.
      const summary = body
        .slice(0, 600)
        .replace(/<\/?[a-z][^>]*>/gi, " ")
        .replace(/\s+/g, " ")
        .trim();
      return {
        index,
        raw,
        title,
        url,
        author,
        date,
        summary,
        keywords: [
          title,
          url,
          author,
          date,
          body,
          row.category,
          row.id,
          row.guid,
        ]
          .filter((v) => typeof v === "string")
          .join("\n")
          .toLowerCase(),
      };
    }),
  };
}

function Article({ row }: { row: Row }): React.ReactElement {
  const t = useTranslations("tools.feed");
  const [expanded, setExpanded] = useState(false);
  const title = row.title || t("untitled");
  const meta = [row.author, row.date].filter(Boolean).join(" · ");
  return (
    <li className="py-3">
      <div className="flex items-start gap-1">
        <button
          type="button"
          className="group min-h-10 min-w-0 flex-1 cursor-pointer text-left"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          <span className="flex items-center gap-1.5">
            <ChevronRight
              aria-hidden
              className={
                "text-muted-foreground size-4 shrink-0 transition-transform group-aria-expanded:rotate-90"
              }
            />
            <span className="group-hover:text-primary text-sm font-semibold wrap-anywhere">
              {title}
            </span>
          </span>
          {meta && (
            <span className="text-muted-foreground mt-0.5 block pl-[22px] text-xs wrap-anywhere">
              {meta}
            </span>
          )}
        </button>
        {row.url && (
          <CopyButton
            value={row.url}
            ariaLabel={t("copyLink", { title })}
            size="sm"
            className="text-muted-foreground hover:text-primary size-10 shrink-0 border-transparent bg-transparent"
          />
        )}
      </div>
      <div className="pl-[22px]">
        {row.summary && (
          <p className="text-muted-foreground mt-1 line-clamp-3 text-[13px] leading-relaxed wrap-anywhere">
            {row.summary}
          </p>
        )}
        {row.url && (
          <p
            className="text-primary mt-1.5 truncate font-mono text-xs"
            dir="ltr"
          >
            {row.url}
          </p>
        )}
      </div>
      {expanded && (
        <CodeSnippet
          label={title}
          className="mt-2"
          value={JSON.stringify(row.raw, null, 2)}
          language="json"
        />
      )}
    </li>
  );
}

async function parseXml(source: string, parser: string): Promise<string> {
  const { executeTool, loadToolById } =
    await import("@utils-live/tools/runtime");
  const tool = await loadToolById(parser);
  if (!tool) throw new Error("Missing feed parser");
  const result = await executeTool(tool, { input: source });
  if (
    !result.success ||
    !isRecord(result.data) ||
    typeof result.data.output !== "string"
  )
    throw new Error("Invalid feed");
  return result.data.output;
}

const pageSize = 16;

export function FeedPreview({
  toolId,
  source,
}: {
  toolId: FeedId;
  source: string;
}): React.ReactElement {
  const t = useTranslations("tools.feed");
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(pageSize);
  const parser = isFeedGenerator(toolId)
    ? toolId.replace("-generator", "-parser")
    : undefined;
  const [decoded, setDecoded] = useState<{ source: string; json?: string }>();
  useEffect(() => {
    if (!parser) return;
    let active = true;
    void parseXml(source, parser).then(
      (json) => {
        if (active) setDecoded({ source, json });
      },
      () => {
        if (active) setDecoded({ source });
      }
    );
    return () => {
      active = false;
    };
  }, [source, parser]);
  const json = parser
    ? decoded?.source === source
      ? decoded.json
      : undefined
    : source;
  const feed = useMemo(() => (json ? readFeed(json) : undefined), [json]);
  const term = query.trim().toLowerCase();
  const rows = useMemo(
    () =>
      term
        ? feed?.rows.filter((row) => row.keywords.includes(term))
        : feed?.rows,
    [term, feed]
  );

  function send(destination: string): void {
    const fragment = startToolHandoff({
      destination,
      input: source,
      options: {},
    });
    router.push("/tools/" + destination + fragment);
  }
  if (parser && decoded?.source !== source)
    return <LoadingSpinner centered label={t("title")} />;
  if (!feed || !rows)
    return (
      <p role="status" className="text-muted-foreground p-4 text-sm">
        {t("unavailable")}
      </p>
    );
  return (
    <section
      aria-label={t("title")}
      className="h-full overflow-y-auto overscroll-contain px-3.5 sm:px-5"
    >
      <div className="flex items-start gap-3 pt-4">
        <span className="bg-primary/10 text-primary grid size-9 shrink-0 place-items-center rounded-lg">
          <Rss className="size-[18px]" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-semibold tracking-tight wrap-anywhere">
            {feed.title || t("untitled")}
          </h2>
          {feed.description && (
            <p className="text-muted-foreground line-clamp-2 text-[13px] leading-relaxed wrap-anywhere">
              {feed.description}
            </p>
          )}
        </div>
      </div>
      {parser && (
        <div className="mt-3 flex flex-wrap gap-2">
          {toolId === "feeds/rss-generator" && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => send("feeds/rss-validator")}
            >
              <FileCheck2 aria-hidden />
              {t("validate")}
            </Button>
          )}
          <Button variant="outline" size="sm" onClick={() => send(parser)}>
            {t("parse")}
            <ArrowRight aria-hidden />
          </Button>
        </div>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2 border-b pb-3">
        <div className="relative min-w-0 grow basis-32">
          <Search
            aria-hidden
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
          />
          <Input
            type="search"
            placeholder={t("filter")}
            aria-label={t("filter")}
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(pageSize);
            }}
            className="min-h-10 w-full pl-9 sm:text-sm"
          />
        </div>
        <span
          aria-live="polite"
          className="text-muted-foreground font-mono text-xs"
        >
          {t("count", { count: rows.length, total: feed.rows.length })}
        </span>
      </div>
      {rows.length ? (
        <ul className="divide-y">
          {rows.slice(0, limit).map((row) => (
            <Article key={row.index} row={row} />
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground py-6 text-center text-sm">
          {t("none")}
        </p>
      )}
      {rows.length > limit && (
        <Button
          variant="outline"
          className="mb-3 w-full"
          onClick={() => setLimit((n) => n + pageSize)}
        >
          {t("more")}
        </Button>
      )}
    </section>
  );
}
