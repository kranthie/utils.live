"use client";

import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/shared/copy-button";

const pageSize = 25;
export function IdentifierList({
  values,
}: {
  values: string[];
}): React.ReactElement {
  const t = useTranslations("tools.batch");
  const labels = useTranslations("tools.csvColumns");
  const [offset, setOffset] = useState(0);
  const list = useRef<HTMLOListElement>(null);
  const duplicates = values.length - new Set(values).size;
  const page = values.slice(offset, offset + pageSize);
  function move(start: number): void {
    setOffset(start);
    if (list.current) list.current.scrollTop = 0;
  }
  return (
    <div className="flex h-full min-w-0 flex-col">
      {values.length > 1 && (
        <div className="text-muted-foreground flex min-h-10 shrink-0 flex-wrap items-center justify-between gap-x-2 border-b pr-1 pl-3 text-xs tabular-nums">
          <span role="status">
            {t("range", {
              first: offset + 1,
              last: offset + page.length,
              total: values.length,
            })}
          </span>
          {duplicates > 0 && (
            <span className="text-foreground bg-accent rounded px-1.5 py-1">
              {t("duplicates")} · {duplicates}
            </span>
          )}
          {values.length > pageSize && (
            <div className="flex items-center">
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-11"
                disabled={offset === 0}
                onClick={() => move(offset - pageSize)}
                aria-label={labels("previous")}
              >
                <ChevronLeft />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-11"
                disabled={offset + pageSize >= values.length}
                onClick={() => move(offset + pageSize)}
                aria-label={labels("next")}
              >
                <ChevronRight />
              </Button>
            </div>
          )}
        </div>
      )}
      <ol
        className="id-values"
        ref={list}
        start={offset + 1}
        data-single={values.length === 1}
        aria-label={t("list")}
        tabIndex={0}
      >
        {page.map((value, i) => (
          <li key={i}>
            {values.length > 1 && (
              <span
                className="text-muted-foreground font-mono text-xs tabular-nums"
                aria-hidden="true"
              >
                {offset + i + 1}
              </span>
            )}
            <div className="id-value">
              <code dir="ltr">{value}</code>
            </div>
            {values.length > 1 && (
              <CopyButton
                className="size-11 border-transparent bg-transparent"
                ariaLabel={t("copy", { index: offset + i + 1 })}
                size="sm"
                value={value}
              />
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
