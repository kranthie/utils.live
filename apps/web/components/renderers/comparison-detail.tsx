"use client";

import { useTranslations } from "next-intl";
import { CopyButton } from "@/components/shared/copy-button";
import { DiffViewer } from "./diff-viewer";
import type { DetailMode } from "@/lib/tools/comparison";
import "@/styles/comparison.css";

type Data = Record<string, unknown>;

interface Words {
  identical: boolean;
  changes: { type: "added" | "removed" | "unchanged"; value: string }[];
  stats: { additions: number; deletions: number };
}

function WordComparison({ data }: { data: Words }): React.ReactElement {
  const t = useTranslations("tools.compare");
  return (
    <div className="diff-words" role="region" aria-label={t("viewer")}>
      {data.identical && (
        <p className="text-success px-4 py-2 text-sm md:col-span-2">
          {t("same")}
        </p>
      )}
      {(["removed", "added"] as const).map((type, i) => (
        <section
          aria-label={t(i ? "secondContent" : "firstContent")}
          key={type}
        >
          <header>
            <span>{t(i ? "right" : "left")}</span>
            <span className="diff-count">
              <b className={i ? "!text-success" : "!text-destructive"}>
                {i ? "+" : "−"}
                {i ? data.stats.additions : data.stats.deletions}
              </b>
            </span>
          </header>
          <pre>
            {data.changes.map((item, j) =>
              item.type === "unchanged" ? (
                item.value
              ) : item.type === type ? (
                <mark data-type={type} key={j}>
                  {item.value}
                </mark>
              ) : null
            )}
          </pre>
        </section>
      ))}
    </div>
  );
}

interface Scores {
  levenshtein: { similarity: number; distance: number };
  jaccard: number;
  dice: number;
  cosine: number;
  overallSimilarity: number;
}
interface Overlap {
  similarity: number;
  commonWords: string[];
  uniqueToFirst: string[];
  uniqueToSecond: string[];
  analysis: string;
}

function Score({ data }: { data: Scores | Overlap }): React.ReactElement {
  const t = useTranslations("tools.compare");
  const percentage = (n: number): string => Math.round(n * 100) / 100 + "%";
  return (
    <div
      role="region"
      aria-label={t("score")}
      tabIndex={0}
      className="focus-visible:ring-ring h-full overflow-auto p-4 text-sm focus-visible:ring-2 focus-visible:ring-inset"
    >
      <div className="mb-4 flex items-baseline gap-3">
        <strong className="text-primary font-mono text-2xl tracking-tight">
          {percentage(
            "similarity" in data ? data.similarity : data.overallSimilarity
          )}
        </strong>
        <span>{t("score")}</span>
      </div>
      {"similarity" in data ? (
        <>
          <p className="text-muted-foreground mb-4">{data.analysis}</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {(
              [
                ["common", data.commonWords],
                ["left", data.uniqueToFirst],
                ["right", data.uniqueToSecond],
              ] as const
            ).map(([name, words]) => (
              <div className="min-w-0" key={name}>
                <h2 className="mb-2 text-xs font-medium">
                  {t(name)} · {words.length}
                </h2>
                <div className="flex flex-wrap gap-1">
                  {words.slice(0, 100).map((word, i) => (
                    <code
                      key={i}
                      className="bg-muted max-w-full rounded px-2 py-1 text-xs wrap-anywhere"
                    >
                      {word}
                    </code>
                  ))}
                </div>
                {words.length > 100 && (
                  <p className="text-muted-foreground mt-2 text-xs">
                    {t("noMore", { count: 100, total: words.length })}
                  </p>
                )}
              </div>
            ))}
          </div>
        </>
      ) : (
        <div className="grid gap-3">
          {(
            [
              ["Levenshtein", data.levenshtein.similarity],
              ["Jaccard", data.jaccard * 100],
              ["Cosine", data.cosine * 100],
              ["Dice", data.dice * 100],
            ] as const
          ).map(([name, n]) => (
            <div
              className="grid grid-cols-[6rem_1fr_4rem] items-center gap-2"
              key={name}
            >
              <span>{name}</span>
              <div
                className="bg-muted h-2 rounded-full"
                role="meter"
                aria-label={name}
                aria-valuenow={n}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="bg-brand h-full rounded-full"
                  style={{ width: percentage(n) }}
                />
              </div>
              <span className="text-right font-mono text-xs">
                {percentage(n)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

interface Difference {
  type: string;
  path?: string;
  section?: string;
  table?: string;
  column?: string;
  detail?: string;
  details?: string;
  oldValue?: unknown;
  newValue?: unknown;
  row?: number;
  data?: unknown;
  changes?: string[];
}

interface Tabular {
  headerDiff: { added: string[]; removed: string[] };
  rowDiff: {
    added: number;
    removed: number;
    modified: number;
    unchanged: number;
  };
}

function recordName(item: Difference): string {
  if (item.path) return item.path;
  if (item.section) return item.section;
  if (item.table) return [item.table, item.column].filter(Boolean).join(".");
  if (typeof item.row === "number" && item.row >= 0)
    return "#" + (item.row + 1);
  return item.changes?.join(", ") ?? "";
}

function Details({ data }: { data: Data }): React.ReactElement {
  const t = useTranslations("tools.compare");
  const csv = useTranslations("tools.grid");
  const rows = (data.differences ?? data.details ?? []) as Difference[];
  const tabular = data.rowDiff ? (data as unknown as Tabular) : undefined;
  const total = tabular
    ? tabular.rowDiff.added + tabular.rowDiff.removed + tabular.rowDiff.modified
    : rows.length;
  const limit = Math.min(rows.length, 100);
  return (
    <div className="h-full overflow-auto">
      {tabular && (
        <div className="bg-muted/40 grid gap-1 border-b p-3 font-mono text-xs">
          <div className="flex flex-wrap gap-x-4 gap-y-1">
            {Object.entries(tabular.rowDiff).map(([key, n]) => (
              <span key={key}>
                {key} <b>{n}</b>
              </span>
            ))}
          </div>
          {tabular.headerDiff.added.length > 0 && (
            <p className="text-success wrap-anywhere">
              + {tabular.headerDiff.added.join(", ")}
            </p>
          )}
          {tabular.headerDiff.removed.length > 0 && (
            <p className="text-destructive wrap-anywhere">
              − {tabular.headerDiff.removed.join(", ")}
            </p>
          )}
        </div>
      )}
      {data.identical || (!rows.length && !tabular) ? (
        <p className="text-success p-4 text-sm">{t("same")}</p>
      ) : null}
      {limit < total && (
        <p className="text-muted-foreground px-4 py-2 text-xs">
          {tabular
            ? csv("preview", { count: limit, total })
            : t("noMore", { count: limit, total })}
        </p>
      )}
      <ol>
        {rows.slice(0, limit).map((item, i) => {
          const path = recordName(item);
          const added = item.type.endsWith("added");
          const removed = item.type.endsWith("removed");
          return (
            <li
              key={i}
              className="grid min-w-0 gap-1.5 border-b px-3 py-2.5 text-[13px] wrap-anywhere sm:px-4"
            >
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span
                  className={
                    "rounded px-2 py-1 text-xs font-medium capitalize " +
                    (added
                      ? "text-success bg-emerald-500/10"
                      : removed
                        ? "text-destructive bg-rose-500/10"
                        : "bg-muted")
                  }
                >
                  {item.type.replaceAll("_", " ")}
                </span>
                {path && (
                  <>
                    <code className="min-w-0 flex-1">{path}</code>
                    <CopyButton
                      value={path}
                      ariaLabel={"Copy " + path}
                      size="sm"
                      className="size-10 border-transparent bg-transparent p-0 md:size-8"
                    />
                  </>
                )}
              </div>
              {(item.detail || item.details) && (
                <p className="leading-relaxed">{item.detail ?? item.details}</p>
              )}
              {"oldValue" in item && (
                <pre className="rounded bg-rose-500/10 px-2 py-1 wrap-anywhere whitespace-pre-wrap">
                  − {JSON.stringify(item.oldValue)}
                </pre>
              )}
              {"newValue" in item && (
                <pre className="rounded bg-emerald-500/10 px-2 py-1 wrap-anywhere whitespace-pre-wrap">
                  + {JSON.stringify(item.newValue)}
                </pre>
              )}
              {"data" in item && (
                <pre className="bg-muted/50 rounded px-2 py-1 wrap-anywhere whitespace-pre-wrap">
                  {JSON.stringify(item.data)}
                </pre>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function ComparisonDetail({
  mode,
  data,
  original,
  modified,
}: {
  mode: DetailMode;
  data: Data;
  original: string;
  modified: string;
}): React.ReactElement {
  if (mode === "lines")
    return (
      <DiffViewer original={original} modified={modified} className="h-full" />
    );
  if (mode === "words")
    return <WordComparison data={data as unknown as Words} />;
  if (mode === "score")
    return <Score data={data as unknown as Scores | Overlap} />;
  return <Details data={data} />;
}
