"use client";

import { useEffect, useRef, useState } from "react";
import {
  useLocale,
  useTranslations,
  NextIntlClientProvider,
  type AbstractIntlMessages,
} from "next-intl";
import { ArrowRight, Search, CornerDownLeft } from "lucide-react";
import { ToolIcon } from "@/components/shared/tool-icon";
import { useSearchIndex } from "@/hooks/use-search-index";
import { useHydrated } from "@/hooks/use-hydrated";

const featured = [
  { id: "json/formatter", name: "JSON Formatter" },
  { id: "regex/regex-tester", name: "Regex Tester" },
  { id: "math/prime-factorization", name: "Prime Factorization" },
  { id: "datetime/unix-timestamp", name: "Unix Timestamp Converter" },
];

export function MissingContent(): React.ReactElement {
  const t = useTranslations("errors.notFound");
  const search = useTranslations("tools.search");
  const actions = useTranslations("common.actions");
  const locale = useLocale();
  const ready = useHydrated();
  const [query, setQuery] = useState("");
  const term = query.trim();
  const { index, retry } = useSearchIndex(!!term);
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const pending = useRef(false);
  useEffect(() => {
    if (!pending.current || index === "loading") return;
    pending.current = false;
    if (document.activeElement === input.current)
      results.current?.querySelector("a")?.click();
  }, [index]);

  const base = "/" + locale;
  const matches = !term
    ? featured
    : typeof index === "string"
      ? []
      : index.search(index.tools, term, { limit: 6 }).map((item) => item.tool);
  const status = !term
    ? t("popularTools")
    : index === "error"
      ? search("indexUnavailable")
      : index === "loading"
        ? search("loadingIndex")
        : matches.length
          ? search("resultsFound", { count: matches.length })
          : search("noToolsFound");

  return (
    <>
      <p className="text-primary flex items-center gap-3 font-mono text-sm font-semibold">
        <span className="bg-primary block h-px w-8" />
        404
      </p>
      <h1 className="mt-3 text-[clamp(2rem,5vw,3.4rem)] leading-[1.08] font-[660] tracking-[-0.05em]">
        {t("heading")}
      </h1>
      <p className="text-muted-foreground mt-3 max-w-xl text-[15px] leading-relaxed sm:text-base">
        {t("description")}
      </p>
      {ready ? (
        <div role="search" className="relative mt-6">
          <Search
            aria-hidden
            className="text-muted-foreground pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2"
          />
          <input
            ref={input}
            className="placeholder:text-muted-foreground bg-card border-input shadow-panel focus-visible:ring-ring h-14 w-full min-w-0 rounded-xl border px-12 text-base outline-none focus-visible:ring-2"
            value={query}
            type="search"
            spellCheck={false}
            autoComplete="off"
            aria-label={search("directoryField")}
            placeholder={search("directoryHint")}
            onChange={(event) => {
              pending.current = false;
              setQuery(event.target.value);
            }}
            onBlur={() => {
              pending.current = false;
            }}
            onKeyDown={(event) => {
              if (event.nativeEvent.isComposing) return;
              const first = results.current?.querySelector("a");
              if (event.key === "Escape") {
                pending.current = false;
                setQuery("");
                event.preventDefault();
              }
              if (!term) return;
              if (event.key === "Enter" && index === "loading") {
                pending.current = true;
                event.preventDefault();
                return;
              }
              if (!first) return;
              if (event.key === "ArrowDown") {
                first.focus();
                event.preventDefault();
              }
              if (event.key === "Enter") {
                event.preventDefault();
                first.click();
              }
            }}
          />
          {term && matches.length > 0 && (
            <CornerDownLeft
              aria-hidden
              className="text-muted-foreground pointer-events-none absolute top-1/2 right-4 hidden size-4 -translate-y-1/2 sm:block"
            />
          )}
        </div>
      ) : (
        <a
          href={base + "/tools"}
          className="bg-card border-input shadow-panel text-primary mt-6 flex h-14 items-center gap-3 rounded-xl border px-4 font-medium hover:underline"
        >
          <Search className="size-5" aria-hidden />
          {search("directoryField")}
        </a>
      )}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-x-3">
        <h2 className="font-semibold" aria-live="polite">
          {status}
        </h2>
        {index === "error" && term && (
          <button
            className="text-primary min-h-11 underline"
            type="button"
            onClick={() => {
              retry();
              input.current?.focus();
            }}
          >
            {actions("retry")}
          </button>
        )}
        <a
          href={base + "/tools"}
          className="text-primary inline-flex min-h-11 items-center gap-1.5 text-sm font-medium hover:underline"
        >
          {t("browseTools")} <ArrowRight aria-hidden className="size-4" />
        </a>
      </div>
      <div
        className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2"
        ref={results}
      >
        {matches.map((tool) => (
          <a
            key={tool.id}
            href={base + "/tools/" + tool.id}
            className="surface tool-link hover:text-primary flex min-w-0 items-center gap-3 p-3 text-sm font-semibold wrap-anywhere sm:p-4"
          >
            <ToolIcon id={tool.id} className="size-9" />
            {tool.name}
          </a>
        ))}
      </div>
      <a
        href={base}
        className="text-primary mt-5 inline-flex min-h-11 items-center text-sm font-medium hover:underline"
      >
        {t("goHome")}
      </a>
    </>
  );
}

export function MissingPageProvider({
  children,
  locale,
  messages,
}: {
  children: React.ReactNode;
  locale: string;
  messages: AbstractIntlMessages;
}): React.ReactElement {
  return (
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
      {children}
    </NextIntlClientProvider>
  );
}
