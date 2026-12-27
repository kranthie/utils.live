"use client";

import type { CsvColumnType, CsvPreview } from "@utils-live/tools/constants";
import type { CsvSelection } from "@/hooks/use-csv-columns";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";

interface Props {
  preview: CsvPreview;
  types?: Record<number, CsvColumnType>;
  defaultType: "auto" | "text";
  error?: string;
  onChange: (selection: CsvSelection) => void;
}

export function CsvColumnTypes({
  preview,
  types = {},
  defaultType,
  error,
  onChange,
}: Props): React.ReactElement {
  const t = useTranslations("tools.csvColumns");
  const { start, total, columns, pageSize } = preview;
  const end = start + columns.length;
  function changeType(index: number, type: CsvColumnType): void {
    const next = { ...types };
    if (type === defaultType) delete next[index];
    else next[index] = type;
    onChange({ types: next, start, preview });
  }

  return (
    <section
      aria-label={t("title")}
      className="bg-card min-w-0 rounded-xl border text-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-3 sm:px-4">
        <h2 className="font-semibold">{t("title")}</h2>
        <Button
          variant="ghost"
          size="sm"
          disabled={Object.keys(types).length === 0}
          onClick={() => onChange({ types: {}, start, preview })}
        >
          {t("reset")}
        </Button>
        <p className="text-muted-foreground w-full">{t("hint")}</p>
        {error && (
          <p className="text-destructive w-full wrap-anywhere">{error}</p>
        )}
      </div>
      <div className="divide-y border-t">
        {columns.map(({ name, samples, inferred }, i) => {
          const index = start + i;
          const labelId = `csv-column-${index}`;
          return (
            <div
              key={index}
              className="grid min-w-0 grid-cols-[minmax(0,1fr)_7rem] items-center gap-x-3 gap-y-1 px-3 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_8rem_8rem] sm:px-4"
            >
              <label htmlFor={labelId} className="font-medium wrap-anywhere">
                {name}
              </label>
              <code
                id={labelId + "-samples"}
                className="text-muted-foreground col-span-2 row-start-3 text-xs wrap-anywhere whitespace-pre-wrap sm:col-span-1 sm:row-auto"
              >
                {samples.join(" · ") || t("empty")}
              </code>
              <span
                id={labelId + "-inferred"}
                className="text-muted-foreground text-xs"
              >
                {t("detected", { type: t(inferred) })}
              </span>
              <select
                id={labelId}
                aria-label={t("select", { name })}
                aria-describedby={labelId + "-inferred " + labelId + "-samples"}
                className="bg-background text-foreground border-input focus-visible:ring-ring col-start-2 row-span-2 row-start-1 min-h-11 cursor-pointer rounded-md border px-2 focus-visible:ring-2 sm:col-auto sm:row-auto sm:min-h-9"
                value={types[index] ?? defaultType}
                onChange={(event) =>
                  changeType(index, event.target.value as CsvColumnType)
                }
              >
                {(["auto", "text", "number", "boolean"] as const).map(
                  (type) => (
                    <option key={type} value={type}>
                      {t(type)}
                    </option>
                  )
                )}
              </select>
            </div>
          );
        })}
      </div>
      {total > pageSize && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t p-3">
          <span className="text-muted-foreground" role="status">
            {t("range", { first: start + 1, last: end, total })}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={!!error || start === 0}
              onClick={() =>
                onChange({ types, start: start - pageSize, preview })
              }
            >
              {t("previous")}
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={!!error || end >= total}
              onClick={() => onChange({ types, start: end, preview })}
            >
              {t("next")}
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
