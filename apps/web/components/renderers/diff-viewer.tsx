"use client";

import { useMemo, useState, useRef } from "react";
import { useTranslations } from "next-intl";
import { ChevronDown, ChevronUp } from "lucide-react";
import { useIsMobile } from "@/hooks/use-media-query";
import {
  alignLines,
  changedSpan,
  type CodeLine,
  type ComparisonRow,
} from "@/lib/tools/line-diff";
import { cn } from "@/lib/utils";
import "@/styles/comparison.css";

function Line({
  line,
  other,
  side,
  numbered,
  changed,
  start,
}: {
  line?: CodeLine;
  other?: CodeLine;
  side: "left" | "right";
  numbered: boolean;
  changed: boolean;
  start?: boolean;
}): React.ReactElement {
  const diff = !changed ? undefined : side === "left" ? "remove" : "add";
  const flag = !changed ? "" : side === "left" ? "−" : "+";
  const parts =
    changed && line && other ? changedSpan(line.text, other.text) : null;
  if (!line)
    return (
      <div
        className="diff-gap"
        data-start={start || undefined}
        aria-hidden="true"
      />
    );
  return (
    <div className="diff-line" data-type={diff} data-start={start || undefined}>
      {numbered && (
        <span aria-hidden="true" className="diff-number">
          {line.number}
        </span>
      )}
      <span className="diff-indicator">{flag}</span>
      <pre>
        {parts ? (
          <>
            {parts[0]}
            {parts[1] && <mark>{parts[1]}</mark>}
            {parts[2]}
          </>
        ) : (
          line.text
        )}
        {"\n"}
      </pre>
    </div>
  );
}

interface DiffViewerProps {
  original: string;
  modified: string;
  showLineNumbers?: boolean;
  className?: string;
}

export function DiffViewer({
  original,
  modified,
  showLineNumbers = true,
  className,
}: DiffViewerProps): React.ReactElement {
  const t = useTranslations("tools.compare");
  const mobile = useIsMobile();
  const [split, setSplit] = useState<boolean>();
  const showSplit = split ?? !mobile;
  const [changesOnly, setChangesOnly] = useState(false);
  const scroll = useRef<HTMLDivElement>(null);
  const aligned = useMemo(
    () => alignLines(original, modified),
    [original, modified]
  );
  const rows = useMemo(
    () =>
      aligned
        ?.map((row, i) => ({
          ...row,
          start: row.changed && !aligned[i - 1]?.changed,
        }))
        .filter((row) => !changesOnly || row.changed),
    [aligned, changesOnly]
  );

  function jump(forward: boolean): void {
    const box = scroll.current;
    if (!box) return;
    const targets = Array.from(
      box.querySelectorAll<HTMLElement>("[data-start]")
    );
    const top =
      box.getBoundingClientRect().top +
      (box.querySelector(".diff-heading")?.getBoundingClientRect().height ?? 0);
    const target = forward
      ? (targets.find((el) => el.getBoundingClientRect().top > top + 1) ??
        targets[0])
      : (targets
          .reverse()
          .find((el) => el.getBoundingClientRect().top < top - 1) ??
        targets[0]);
    if (target) box.scrollTop += target.getBoundingClientRect().top - top;
  }

  function line(
    row: ComparisonRow,
    side: "left" | "right",
    start: boolean,
    key: string
  ): React.ReactElement {
    return (
      <Line
        key={key}
        line={row[side]}
        other={row[side === "left" ? "right" : "left"]}
        side={side}
        numbered={showLineNumbers}
        changed={row.changed}
        start={start}
      />
    );
  }

  if (!rows || !aligned)
    return (
      <div
        className={cn("overflow-auto p-4", className)}
        role="region"
        aria-label={t("viewer")}
      >
        <p className="text-muted-foreground text-sm">{t("limit")}</p>
        {[original, modified].map((source, index) => (
          <div key={index}>
            <h3 className="mt-3 mb-2 text-sm font-medium">
              {index ? t("right") : t("left")}
            </h3>
            <pre className="bg-muted max-h-56 overflow-auto rounded-lg p-3 text-xs">
              {source}
            </pre>
          </div>
        ))}
      </div>
    );
  const changes = rows.filter((row) => row.changed);
  const added = changes.filter((row) => row.right).length;
  const removed = changes.filter((row) => row.left).length;

  return (
    <div
      className={cn("diff-view", className)}
      role="region"
      aria-label={t("viewer")}
    >
      <div className="diff-controls">
        <div className="diff-pick">
          <button
            type="button"
            aria-pressed={showSplit}
            onClick={() => setSplit(true)}
          >
            {t("split")}
          </button>
          <button
            type="button"
            aria-pressed={!showSplit}
            onClick={() => setSplit(false)}
          >
            {t("unified")}
          </button>
        </div>
        {changes.length > 0 ? (
          <>
            <button
              type="button"
              className="diff-filter"
              aria-pressed={changesOnly}
              onClick={() => setChangesOnly(!changesOnly)}
            >
              {t("only")}{" "}
              <span className="diff-count" dir="ltr">
                <b>+{added}</b> <b>−{removed}</b>
              </span>
            </button>
            <div className="ml-auto flex">
              <button
                type="button"
                title={t("prev")}
                aria-label={t("prev")}
                onClick={() => jump(false)}
              >
                <ChevronUp size={16} />
              </button>
              <button
                type="button"
                title={t("next")}
                aria-label={t("next")}
                onClick={() => jump(true)}
              >
                <ChevronDown size={16} />
              </button>
            </div>
          </>
        ) : (
          <span className="text-success">{t("same")}</span>
        )}
      </div>
      <div className="diff-scroll" ref={scroll} tabIndex={0}>
        {showSplit ? (
          <div
            className="diff-split"
            style={{
              gridTemplateRows: "repeat(" + (rows.length + 1) + ", auto)",
            }}
          >
            {(["left", "right"] as const).map((side) => (
              <div
                key={side}
                className="diff-side"
                role="region"
                aria-label={
                  side === "left" ? t("firstContent") : t("secondContent")
                }
              >
                <div className="diff-heading">{t(side)}</div>
                {rows.map((row, i) =>
                  line(row, side, side === "left" && row.start, String(i))
                )}
              </div>
            ))}
          </div>
        ) : (
          rows.map((row, i) => (
            <div key={i}>
              {row.left && line(row, "left", row.start, "left")}
              {row.changed &&
                row.right &&
                line(row, "right", row.start && !row.left, "right")}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
