"use client";

import { useMemo, useState } from "react";
import { ListFilter } from "lucide-react";
import { useTranslations } from "next-intl";
import {
  firstRecord,
  comparisons,
  type Comparison,
  parseCondition,
  conditionFor,
} from "@utils-live/tools/csv-preview";
import { Button } from "@/components/ui/button";
import "@/styles/csv.css";

export function CsvFilter({
  source,
  options,
  summary,
  onApply,
}: {
  source: string;
  options: Record<string, unknown>;
  summary?: { count: number; total: number };
  onApply: (filter: string) => void;
}): React.ReactElement | null {
  const t = useTranslations("tools.grid");
  const delimiter =
    typeof options.delimiter === "string" ? options.delimiter : ",";
  const header = options.header !== false;
  const filter = typeof options.filter === "string" ? options.filter : "";
  const fields = useMemo(() => {
    const row = firstRecord(source, delimiter);
    const seen = new Set<string>();
    const duplicates = new Set<string>();
    for (const name of row) {
      if (seen.has(name)) duplicates.add(name);
      seen.add(name);
    }
    return row.map((name, i) => ({
      column: header ? name : String(i),
      invalid: header && (duplicates.has(name) || /[\r\n]/.test(name)),
    }));
  }, [source, delimiter, header]);

  if (!fields.length || fields.length > 500) return null;
  return (
    <section className="csv-condition" aria-label={t("condition")}>
      <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="inline-flex items-center gap-1.5 text-sm font-semibold">
          <ListFilter size={16} className="text-primary" />
          {t("condition")}
        </h2>
        {filter && (
          <code
            className="bg-muted max-w-full min-w-0 truncate rounded px-1.5 py-1 text-xs"
            title={filter}
          >
            {filter}
          </code>
        )}
        <span
          role="status"
          className="text-muted-foreground ml-auto text-xs tabular-nums"
        >
          {summary && t("filtered", summary)}
        </span>
      </div>
      <Condition
        key={JSON.stringify([filter, header, delimiter])}
        fields={fields}
        filter={filter}
        header={header}
        onApply={onApply}
      />
    </section>
  );
}

function Condition({
  fields,
  filter,
  header,
  onApply,
}: {
  fields: { column: string; invalid: boolean }[];
  filter: string;
  header: boolean;
  onApply: (filter: string) => void;
}): React.ReactElement {
  const t = useTranslations("tools.grid");
  const initial = parseCondition(filter);
  const [field, setField] = useState(initial?.column);
  const [operator, setOperator] = useState<Comparison>(
    initial?.operator ?? "=="
  );
  const [value, setValue] = useState(initial?.value ?? "");
  const selected =
    fields.find((it) => !it.invalid && it.column === field) ??
    fields.find((it) => !it.invalid);
  const numeric = /^[<>]/.test(operator);
  const incomplete =
    !selected ||
    (numeric && (!value.trim() || !Number.isFinite(Number(value))));
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (selected && !incomplete)
          onApply(conditionFor(selected.column, operator, value));
      }}
    >
      <select
        aria-label={t("column", { n: "" })}
        value={selected?.column ?? ""}
        onChange={(e) => setField(e.target.value)}
      >
        {fields.map(({ column, invalid }, i) => (
          <option value={column} key={i} disabled={invalid}>
            {header && column.trim() ? column : t("column", { n: i + 1 })}
          </option>
        ))}
      </select>
      <select
        aria-label={t("operator")}
        value={operator}
        onChange={(e) => setOperator(e.target.value as Comparison)}
      >
        {comparisons.map((op) => (
          <option key={op} value={op}>
            {op}
            {op === "==" || op === "!=" ? ' "…"' : ""}
          </option>
        ))}
      </select>
      <input
        placeholder={t("value")}
        aria-label={t("value")}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        autoComplete="off"
        spellCheck={false}
      />
      <Button type="submit" disabled={incomplete}>
        {t("apply")}
      </Button>
      {filter && (
        <Button type="button" variant="ghost" onClick={() => onApply("")}>
          {t("clear")}
        </Button>
      )}
    </form>
  );
}
