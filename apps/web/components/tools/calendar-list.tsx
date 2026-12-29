"use client";
import { useMemo, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import { CopyButton } from "@/components/shared/copy-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export interface CalendarEntry {
  original: string;
  parsed?: string;
  format?: string;
  candidates?: string[];
}
export interface Holiday {
  date: string;
  name: string;
}
const pageSize = 12;

export function CalendarList({
  items,
  onShowAll,
  onCopy,
}: {
  items: CalendarEntry[] | Holiday[];
  onShowAll?: () => void;
  onCopy?: () => void;
}): React.ReactElement {
  const t = useTranslations("tools.calendar");
  const locale = useLocale();
  const weekday = useMemo(
    () =>
      new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" }),
    [locale]
  );
  const [filter, setFilter] = useState("");
  const [offset, setOffset] = useState(0);
  const { rows, list } = useMemo(() => {
    const needle = filter.trim().toLowerCase();
    const rows = items
      .map(
        (item): CalendarEntry =>
          "date" in item ? { original: item.name, parsed: item.date } : item
      )
      .filter(
        (row) =>
          !needle ||
          [
            row.original,
            row.parsed,
            row.format,
            ...(row.candidates ?? []),
          ].some((s) => s?.toLowerCase().includes(needle))
      );
    return {
      rows,
      list: rows.flatMap((row) => (row.parsed ? [row.parsed] : [])),
    };
  }, [filter, items]);
  const start = offset >= rows.length ? 0 : offset;
  const incomplete = rows.length - list.length;
  return (
    <section
      className="h-full overflow-auto px-3 py-2 sm:px-4"
      aria-label={t("dates")}
    >
      <div className="flex flex-wrap items-center gap-2 py-1">
        <p
          className="mr-auto flex items-center gap-1.5 text-sm font-medium"
          role="status"
        >
          <CalendarDays aria-hidden className="text-primary size-4" />{" "}
          {t("count", { count: list.length, total: rows.length })}
        </p>
        {list.length > 0 && (
          <CopyButton
            className="bg-card text-primary hover:bg-muted border"
            label={t("copyList")}
            ariaLabel={t("copyList")}
            value={list.join("\n")}
            size="sm"
            onCopy={onCopy}
          />
        )}
      </div>
      {onShowAll && (
        <Button type="button" variant="outline" size="sm" onClick={onShowAll}>
          {t("all")}
        </Button>
      )}
      {items.length > pageSize && (
        <Input
          className="my-2"
          type="search"
          aria-label={t("filter")}
          placeholder={t("filter")}
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            setOffset(0);
          }}
        />
      )}
      {!!incomplete && (
        <p className="text-muted-foreground py-2 text-xs leading-relaxed">
          {t("skipped", { count: incomplete })}
        </p>
      )}
      <ul className="divide-y">
        {rows
          .slice(start, start + pageSize)
          .map(({ original, parsed, format, candidates }, i) => (
            <li
              key={i + start}
              className="flex flex-wrap items-center gap-x-3 gap-y-1 py-3"
            >
              <div className="min-w-0 grow basis-40 space-y-0.5">
                <p className="font-medium wrap-anywhere">{original}</p>
                {format && (
                  <p className="text-muted-foreground font-mono text-xs wrap-anywhere">
                    {format}
                  </p>
                )}
              </div>
              {parsed ? (
                <div className="flex items-center gap-2">
                  <span className="text-muted-foreground text-xs">
                    {weekday.format(new Date(parsed + "T00:00:00Z"))}
                  </span>
                  <time className="font-mono text-sm" dateTime={parsed}>
                    {parsed}
                  </time>
                  <CopyButton
                    size="sm"
                    onCopy={onCopy}
                    value={parsed}
                    ariaLabel={t("copy", { date: parsed })}
                    className="w-11 border-transparent bg-transparent"
                  />
                </div>
              ) : (
                <span
                  className={
                    candidates
                      ? "text-sm font-medium text-amber-800 dark:text-amber-300"
                      : "text-destructive text-sm font-medium"
                  }
                >
                  {t(candidates ? "ambiguous" : "invalid")}
                </span>
              )}
              {candidates && (
                <div className="bg-muted/60 flex basis-full flex-wrap items-center gap-1.5 rounded-lg px-2 py-1.5 text-xs">
                  <span className="text-muted-foreground basis-full">
                    {t(parsed ? "alternate" : "possible")}
                  </span>
                  {candidates
                    .filter((v) => v !== parsed)
                    .map((v) => (
                      <span
                        key={v}
                        className="bg-card inline-flex min-w-0 flex-wrap items-center gap-1 rounded-lg border pl-2 font-mono"
                      >
                        {v}
                        <CopyButton
                          value={v}
                          onCopy={onCopy}
                          ariaLabel={t("copy", { date: v })}
                          size="sm"
                          className="w-10 border-transparent bg-transparent"
                        />
                      </span>
                    ))}
                </div>
              )}
            </li>
          ))}
      </ul>
      {!rows.length && (
        <p className="text-muted-foreground py-6 text-center text-sm">
          {t("none")}
        </p>
      )}
      {rows.length > pageSize && (
        <div className="flex flex-wrap items-center justify-between gap-1 border-t py-2">
          <Button
            type="button"
            size="icon"
            variant="outline"
            aria-label={t("previous")}
            disabled={start === 0}
            onClick={() => setOffset(start - pageSize)}
          >
            <ChevronLeft aria-hidden />
          </Button>
          <span className="text-muted-foreground font-mono text-xs">
            {start + 1}–{Math.min(start + pageSize, rows.length)} /{" "}
            {rows.length}
          </span>
          <Button
            type="button"
            size="icon"
            variant="outline"
            aria-label={t("next")}
            disabled={start + pageSize >= rows.length}
            onClick={() => setOffset(start + pageSize)}
          >
            <ChevronRight aria-hidden />
          </Button>
        </div>
      )}
    </section>
  );
}
