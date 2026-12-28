"use client";

import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, RotateCcw, SearchX } from "lucide-react";
import type { RegexPreviewMatch } from "@utils-live/tools/regex-worker";
import { CopyButton } from "@/components/shared/copy-button";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/utils";

const flagOptions = ["g", "i", "m", "s", "u", "y"] as const;
const fieldStyle =
  "bg-background focus-visible:ring-ring min-w-0 w-full h-11 rounded-lg border px-3 font-mono text-base font-normal focus-visible:ring-2 focus-visible:outline-hidden md:text-sm";
const actionStyle =
  "hover:bg-accent focus-visible:ring-ring inline-flex size-11 shrink-0 items-center justify-center rounded-lg focus-visible:ring-2 disabled:pointer-events-none disabled:opacity-40 md:size-9";

export function RegexControls({
  options,
  onChange,
  modified,
  onReset,
}: {
  options: Record<string, unknown>;
  onChange: (values: Record<string, unknown>) => void;
  modified: boolean;
  onReset: () => void;
}): React.ReactElement {
  const t = useTranslations("tools.regexWorkspace");
  const shell = useTranslations("tools.shell");
  const ready = useHydrated();
  const help = useId();
  const pattern =
    typeof options.pattern === "string" ? options.pattern : "\\w+";
  const flags = typeof options.flags === "string" ? options.flags : "g";

  return (
    <div className="min-w-0 flex-1 space-y-2">
      <div className="flex min-w-0 items-start gap-2 sm:gap-3">
        <label className="grid min-w-0 flex-1 gap-1 text-sm font-medium">
          {t("pattern")}
          <textarea
            rows={1}
            className={cn(
              fieldStyle,
              "field-sizing-content h-auto max-h-32 min-h-11 resize-y py-2.5 leading-5 break-all"
            )}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing)
                e.preventDefault();
            }}
            value={pattern}
            aria-describedby={help}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            onChange={(event) =>
              onChange({ ...options, pattern: event.target.value })
            }
            disabled={!ready}
          />
        </label>
        <label className="grid w-[4.25rem] gap-1 text-sm font-medium sm:w-24">
          {t("flags")}
          <input
            className={fieldStyle}
            type="text"
            value={flags}
            autoCapitalize="off"
            autoCorrect="off"
            autoComplete="off"
            spellCheck={false}
            onChange={(event) =>
              onChange({ ...options, flags: event.target.value })
            }
            disabled={!ready}
          />
        </label>
        <button
          type="button"
          aria-label={shell("resetAriaLabel")}
          title={shell("resetAriaLabel")}
          className={cn(actionStyle, "text-muted-foreground mt-6 md:size-11")}
          onClick={onReset}
          disabled={!ready || !modified}
        >
          <RotateCcw aria-hidden className="size-4" />
        </button>
      </div>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <div
          className="flex shrink-0 items-center gap-1"
          role="group"
          aria-label={t("toggle")}
        >
          {flagOptions.map((flag) => {
            const active = flags.includes(flag);
            return (
              <button
                key={flag}
                type="button"
                title={t(`help.${flag}`)}
                aria-label={`${t(flag)} (${flag})`}
                aria-pressed={active}
                disabled={!ready}
                className={cn(
                  actionStyle,
                  "border font-mono text-sm font-semibold",
                  active
                    ? "border-primary/25 bg-primary/10 text-primary hover:bg-primary/15"
                    : "text-muted-foreground"
                )}
                onClick={() =>
                  onChange({
                    ...options,
                    flags: active ? flags.replaceAll(flag, "") : flags + flag,
                  })
                }
              >
                {flag}
              </button>
            );
          })}
        </div>
        <p
          id={help}
          className="text-muted-foreground min-w-0 flex-[1_1_18rem] text-xs leading-relaxed"
        >
          {t("anchors")}
        </p>
        <details className="min-w-0 text-[13px]">
          <summary className="text-primary cursor-pointer py-1 font-medium">
            {t("guide")}
          </summary>
          <dl className="grid gap-2 py-2 sm:grid-cols-2">
            {flagOptions.map((flag) => (
              <div key={flag}>
                <dt className="font-medium">
                  <code className="text-primary">{flag}</code> · {t(flag)}
                </dt>
                <dd className="text-muted-foreground">{t(`help.${flag}`)}</dd>
              </div>
            ))}
          </dl>
        </details>
      </div>
    </div>
  );
}

function CapturedText({
  label,
  value,
}: {
  label: string;
  value: string | null;
}): React.ReactElement {
  const t = useTranslations("tools.regexWorkspace");
  return (
    <div
      className="flex min-h-11 items-center gap-2 border-t"
      role="group"
      aria-label={label}
    >
      <span className="text-muted-foreground max-w-[40%] shrink-0 text-xs break-all">
        {label}
      </span>
      {value === null ? (
        <span className="text-muted-foreground text-xs italic">
          {t("unmatched")}
        </span>
      ) : (
        <>
          <code className="min-w-0 flex-1 text-[13px] break-all whitespace-pre-wrap">
            {JSON.stringify(value.slice(0, 250))}
            {value.length > 250 ? "…" : ""}
          </code>
          <CopyButton
            size="sm"
            value={value}
            className="size-10 shrink-0 border-0 p-0 shadow-none md:size-8"
          />
        </>
      )}
    </div>
  );
}

export function RegexMatches({
  source,
  data,
}: {
  source: string;
  data: Record<string, unknown>;
}): React.ReactElement {
  const t = useTranslations("tools.regexWorkspace");
  const preview = data.preview as RegexPreviewMatch[] | undefined;
  const count = Number(data.matchCount);
  const [selected, setSelected] = useState(0);
  const text = useRef<HTMLDivElement>(null);

  const index = Math.min(selected, Math.max(0, (preview?.length ?? 0) - 1));
  useEffect(() => {
    // Keep the current match in view without moving focus or scrolling the page.
    const box = text.current;
    const target = box?.querySelector<HTMLElement>(`[data-match="${index}"]`);
    if (!box || !target) return;
    const top =
      target.getBoundingClientRect().top - box.getBoundingClientRect().top;
    if (top < 0 || top + target.offsetHeight > box.clientHeight)
      box.scrollTop += top - box.clientHeight / 3;
  }, [index, preview]);

  if (!preview?.length) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 overflow-auto p-4 text-center text-sm">
        <SearchX aria-hidden className="text-muted-foreground size-6" />
        <strong>{t(count ? "unavailable" : "none")}</strong>
        <p className="text-muted-foreground max-w-xs text-xs leading-relaxed">
          {t(
            count
              ? "reportTip"
              : String(data.flags).includes("y")
                ? "stickyTip"
                : "tip"
          )}
        </p>
      </div>
    );
  }

  const current = preview[index]!;
  const highlights: ReactNode[] = [];
  let cursor = 0;
  preview.forEach(({ start, end }, i) => {
    highlights.push(source.slice(cursor, start));
    highlights.push(
      <button
        key={i}
        data-match={i}
        type="button"
        aria-label={t("match", { index: i + 1, start, end })}
        aria-pressed={i === index}
        tabIndex={i === index ? 0 : -1}
        className={cn(
          "focus-visible:ring-ring inline-block max-w-full cursor-pointer rounded-lg border-2 border-transparent bg-clip-padding px-2 py-1 text-left align-middle leading-5 break-all whitespace-pre-wrap focus-visible:ring-2",
          i === index
            ? "bg-primary text-primary-foreground"
            : "bg-primary/15 text-foreground hover:bg-primary/25"
        )}
        onClick={() => setSelected(i)}
      >
        {start === end ? "│" : source.slice(start, end)}
      </button>
    );
    cursor = end;
  });
  highlights.push(source.slice(cursor));

  return (
    <section
      aria-label={t("inspector")}
      className="flex h-full min-h-0 flex-col overflow-auto text-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-1 border-b px-3">
        <strong
          aria-live="polite"
          className="py-2 text-[13px] font-semibold tabular-nums"
        >
          {t("counter", { index: index + 1, count })}
        </strong>
        <div className="flex">
          <button
            aria-label={t("previous")}
            className={actionStyle}
            disabled={preview.length === 1}
            type="button"
            onClick={() =>
              setSelected((index + preview.length - 1) % preview.length)
            }
          >
            <ChevronLeft aria-hidden className="size-4" />
          </button>
          <button
            aria-label={t("next")}
            className={actionStyle}
            disabled={preview.length === 1}
            type="button"
            onClick={() => setSelected((index + 1) % preview.length)}
          >
            <ChevronRight aria-hidden className="size-4" />
          </button>
        </div>
      </div>
      {count > preview.length && (
        <p className="text-muted-foreground px-3 pt-2 text-xs">
          {t("limit", { visible: preview.length, count })}
        </p>
      )}
      <div
        ref={text}
        className="min-h-20 overflow-auto p-3 font-mono text-sm leading-6 break-all whitespace-pre-wrap"
      >
        {highlights}
      </div>
      <div
        key={index}
        className="bg-muted/30 max-h-[55%] min-h-20 shrink-0 overflow-auto border-y px-3"
      >
        <p className="text-muted-foreground py-2 text-xs tabular-nums">
          {current.start === current.end ? t("zeroWidth") + " · " : ""}
          {t("position", { start: current.start, end: current.end })}
        </p>
        <CapturedText
          label={t("fullMatch")}
          value={source.slice(current.start, current.end)}
        />
        {current.captures.map(({ index: number, name, range }) => (
          <CapturedText
            key={number ?? name}
            label={[number !== null ? t("group", { n: number }) : null, name]
              .filter(Boolean)
              .join(" · ")}
            value={range ? source.slice(...range) : null}
          />
        ))}
      </div>
    </section>
  );
}
