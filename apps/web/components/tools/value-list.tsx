"use client";

import type { ExtractedValue, ValueFilter } from "@/lib/tools/extracted-values";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CopyButton } from "@/components/shared/copy-button";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const pageSize = 25;

/** Render plain text only. Never dereference a URL or load a remote image. */
export function ValueList({
  values,
  total,
  canDeduplicate,
  filter,
  onFilter,
  onCopy,
}: {
  values: ExtractedValue[];
  total: number;
  canDeduplicate: boolean;
  filter: ValueFilter;
  onFilter: (next: ValueFilter) => void;
  onCopy?: () => void;
}): React.ReactElement {
  const t = useTranslations("tools.extraction");
  const nav = useTranslations("tools.csvColumns");
  const [offset, setOffset] = useState(0);
  const start = offset < values.length ? offset : 0;
  const end = Math.min(values.length, start + pageSize);
  const change = (next: ValueFilter): void => {
    setOffset(0);
    onFilter(next);
  };
  return (
    <section
      aria-label={t("title")}
      className="flex h-full min-w-0 flex-col overflow-auto"
    >
      <div className="shrink-0 space-y-1 border-b p-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <Input
            type="search"
            value={filter.query}
            onChange={(e) => change({ ...filter, query: e.target.value })}
            aria-label={t("search")}
            placeholder={t("search")}
            className="min-w-0 flex-[1_1_8rem] text-base sm:text-sm"
          />
          {canDeduplicate && (
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={filter.unique}
                onChange={(e) =>
                  change({ ...filter, unique: e.target.checked })
                }
                className="accent-primary size-4"
              />
              {t("unique")}
            </label>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
          <span role="status" className="font-medium tabular-nums">
            {t("count", { count: values.length, total })}
          </span>
          {values.length > pageSize && (
            <div className="inline-flex items-center gap-1 tabular-nums">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={start === 0}
                aria-label={nav("previous")}
                onClick={() => setOffset(start - pageSize)}
              >
                <ChevronLeft aria-hidden="true" />
              </Button>
              <span>
                {start + 1}–{end}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                disabled={end === values.length}
                aria-label={nav("next")}
                onClick={() => setOffset(end)}
              >
                <ChevronRight aria-hidden="true" />
              </Button>
            </div>
          )}
        </div>
        <p className="text-muted-foreground text-xs leading-relaxed">
          {t("hint")}
        </p>
      </div>
      {values.length ? (
        <ol
          key={start}
          start={start + 1}
          tabIndex={0}
          aria-label={t("title")}
          className="min-h-20 divide-y overflow-auto"
        >
          {values.slice(start, end).map(({ value, label }, i) => (
            <li
              key={start + i}
              className="flex min-w-0 items-center gap-2 px-3 py-1.5"
            >
              <span
                className="text-muted-foreground text-xs tabular-nums"
                aria-hidden="true"
              >
                {start + i + 1}
              </span>
              <div className="min-w-0 flex-1 text-sm wrap-anywhere">
                {label && label !== value && (
                  <div dir="auto" className="text-muted-foreground text-xs">
                    {label}
                  </div>
                )}
                <code dir="auto">{value}</code>
              </div>
              <CopyButton
                key={value}
                ariaLabel={t("copy", { index: start + i + 1 })}
                value={value}
                onCopy={onCopy}
                size="sm"
                className="size-11 shrink-0 border-transparent bg-transparent"
              />
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-muted-foreground m-auto p-4 text-sm">{t("empty")}</p>
      )}
    </section>
  );
}
