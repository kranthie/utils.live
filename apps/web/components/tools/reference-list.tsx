"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Check, ChevronLeft, ChevronRight, Copy, SearchX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useClipboard } from "@/hooks/use-clipboard";
import type { ReferenceEntry } from "@/lib/tools/reference-list";

const size = 12;

function CopyValue({
  field,
  label,
  value,
  subject,
  onCopy,
}: {
  field: string;
  label: string;
  value: string;
  subject: string;
  onCopy?: () => void;
}): React.ReactElement {
  const t = useTranslations("tools.lookup");
  const feedback = useTranslations("common.actions");
  const { copy, copied, error } = useClipboard();
  const title = t("copy", {
    name: [label, value === "\u00A0" ? "U+00A0" : value, subject]
      .filter(Boolean)
      .join(" · "),
  });
  const keys = field === "macOS" || field === "windowsLinux";
  async function copyValue(): Promise<void> {
    if (await copy(value)) onCopy?.();
  }
  return (
    <button
      type="button"
      data-field={field}
      className="reference-value"
      aria-label={title}
      title={title}
      onClick={() => void copyValue()}
    >
      <span className="min-w-0 text-start">
        <span className="text-muted-foreground mb-0.5 block text-xs font-medium">
          {label}
        </span>
        {keys ? (
          <kbd>{value}</kbd>
        ) : (
          <code>{value === "\u00A0" ? "U+00A0" : value}</code>
        )}
      </span>
      {copied ? (
        <Check aria-hidden="true" className="text-success" />
      ) : (
        <Copy aria-hidden="true" />
      )}
      <span
        role="status"
        className={error ? "text-destructive text-xs" : "sr-only"}
      >
        {copied ? feedback("copied") : error ? feedback("tryAgain") : ""}
      </span>
    </button>
  );
}

function ReferenceItem({
  row,
  onCopy,
}: {
  row: ReferenceEntry;
  onCopy?: () => void;
}): React.ReactElement {
  const t = useTranslations("tools.lookup");
  const title = row.name ?? row.action ?? row.description ?? "";
  const labels: Record<string, string> = {
    alpha2: "Alpha-2",
    alpha3: "Alpha-3",
    dialCode: t("dialCode"),
    code: t("code"),
    symbol: t("symbol"),
    windowsLinux: "Windows/Linux",
    macOS: "macOS",
    command: t("command"),
    emoji: "Emoji",
    unicode: "Unicode",
    extension: t("extension"),
    mimeType: "MIME",
    entity: t("entity"),
    character: t("character"),
    decimal: t("decimal"),
    header: t("header"),
    example: t("example"),
  };
  return (
    <li className="reference-item">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-1">
        <span className="min-w-0 text-sm font-semibold wrap-anywhere select-all">
          {title}
        </span>
        {row.category && (
          <span className="text-muted-foreground font-mono text-[11px] uppercase">
            {row.category}
          </span>
        )}
      </div>
      <div className="flex min-w-0 flex-wrap items-stretch gap-1.5">
        {Object.entries(row).map(
          ([key, value]) =>
            labels[key] && (
              <CopyValue
                key={key}
                field={key}
                value={value}
                label={labels[key]}
                subject={title}
                onCopy={onCopy}
              />
            )
        )}
      </div>
    </li>
  );
}

export function ReferenceList({
  entries,
  onReset,
  onCopy,
}: {
  entries: ReferenceEntry[];
  onReset: () => void;
  onCopy?: () => void;
}): React.ReactElement {
  const t = useTranslations("tools.lookup");
  const action = useTranslations("common.actions");
  const page = useTranslations("tools.csvColumns");
  const batch = useTranslations("tools.batch");
  const list = useRef<HTMLOListElement>(null);
  const [offset, setOffset] = useState(0);
  const rows = entries.slice(offset, offset + size);
  function move(next: number): void {
    setOffset(next);
    if (list.current) list.current.scrollTop = 0;
  }
  if (!entries.length)
    return (
      <div className="text-muted-foreground flex h-full flex-col items-center justify-center gap-3 text-sm">
        <SearchX aria-hidden="true" />
        <p>{t("empty")}</p>
        <Button type="button" variant="outline" onClick={onReset}>
          {action("reset")}
        </Button>
      </div>
    );
  return (
    <div className="flex h-full min-w-0 flex-col">
      {entries.length > size && (
        <div className="text-muted-foreground flex shrink-0 items-center justify-between border-b pr-1 pl-4 text-xs tabular-nums">
          <span role="status">
            {batch("range", {
              first: offset + 1,
              last: offset + rows.length,
              total: entries.length,
            })}
          </span>
          <div className="flex items-center">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-11 md:size-9"
              disabled={!offset}
              onClick={() => move(offset - size)}
              aria-label={page("previous")}
            >
              <ChevronLeft />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-11 md:size-9"
              disabled={offset + size >= entries.length}
              onClick={() => move(offset + size)}
              aria-label={page("next")}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
      )}
      <ol
        ref={list}
        className="reference-list"
        data-compact={rows.length <= 3}
        start={offset + 1}
        tabIndex={0}
        aria-label={batch("list")}
      >
        {rows.map((row, i) => (
          <ReferenceItem key={offset + i} row={row} onCopy={onCopy} />
        ))}
      </ol>
    </div>
  );
}
