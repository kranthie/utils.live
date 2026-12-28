"use client";

import type { ReactNode } from "react";
import {
  ArrowRight,
  ArrowRightLeft,
  BookOpen,
  Check,
  CircleAlert,
  Download,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useHydrated } from "@/hooks/use-hydrated";
import { SearchableSelect } from "@/components/forms/searchable-select";
import { CopyButton } from "@/components/shared/copy-button";
import {
  DownloadButton,
  downloadBlob,
} from "@/components/shared/download-button";
import { Button } from "@/components/ui/button";
import type { SchemaField, Values } from "@/lib/tools/form-schema";
import { getUnits, isConversion } from "@/lib/tools/units";
import "@/styles/units.css";

interface UnitWorkspaceProps {
  id: string;
  schema: SchemaField;
  options: Values;
  onOptionsChange: (settings: Values) => void;
  text: boolean;
  input: string;
  onChange: (value: string) => void;
  output: unknown;
  error?: string;
  onLoadSample?: () => void;
  onReset?: () => void;
  onCopy?: () => void;
  children: ReactNode;
}

export function UnitWorkspace({
  id,
  schema,
  options,
  onOptionsChange,
  text,
  input,
  onChange,
  output,
  error,
  onLoadSample,
  onReset,
  onCopy,
  children,
}: UnitWorkspaceProps): React.ReactElement {
  const t = useTranslations("tools.units");
  const ready = useHydrated();
  const shell = useTranslations("tools.shell");
  const entry = useTranslations("editor.input");
  const out = useTranslations("editor.output");
  const group = getUnits(id, schema, options);
  if (!group) return <>{children}</>;
  const { from, to, choices, pairs } = group;
  const result = isConversion(output) ? output : undefined;
  const currency = id === "math/currency-converter";
  const value = result?.conversions[to.value];
  const digitOptions = schema.properties?.digits?.enum;
  const digits = typeof options.digits === "string" ? options.digits : "auto";
  const changed =
    digits !== "auto" ||
    from.value !== schema.properties?.from?.default ||
    to.value !== schema.properties?.to?.default;
  const rounded = (key: string): boolean =>
    currency || !!result?.rounded.includes(key);
  const select = (left: string, right: string): void =>
    onOptionsChange({ ...options, from: left, to: right });
  const pick = (side: "from" | "to"): React.ReactElement => (
    <SearchableSelect
      disabled={!ready}
      name={"unit-" + side}
      label={t(side)}
      className="unit-select"
      options={choices}
      value={side === "from" ? from.value : to.value}
      filterFn={(item, query) =>
        [item.value, item.label].some((part) =>
          part.toLowerCase().includes(query.trim().toLowerCase())
        )
      }
      onChange={(next) => {
        if (next)
          select(
            side === "from" ? next : from.value,
            side === "to" ? next : to.value
          );
      }}
    />
  );
  const swap = (
    <Button
      type="button"
      variant="outline"
      size="icon"
      className="unit-swap"
      disabled={!ready}
      title={t("swap")}
      aria-label={t("swap")}
      onClick={() => select(to.value, from.value)}
    >
      <ArrowRightLeft aria-hidden="true" />
    </Button>
  );
  const name = id.slice(5);
  const unitValue = (unit: string): string => {
    const number = result?.conversions[unit];
    return number && currency
      ? number + "\n\n" + t("exampleRates")
      : (number ?? "");
  };
  const exportTable = (): void => {
    if (!result) return;
    const csv =
      [
        [
          "unit",
          "symbol",
          "value",
          "rounded",
          ...(currency ? ["rates"] : []),
          "source",
        ],
        ...choices.map((item) => [
          item.name,
          item.symbol,
          result.conversions[item.value]!,
          String(result.rounded.includes(item.value)),
          ...(currency ? ["Illustrative only"] : []),
          String(item.value === from.value),
        ]),
      ]
        .map((row) =>
          row
            .map((cell) =>
              /[",\r\n]/.test(cell)
                ? '"' + cell.replaceAll('"', '""') + '"'
                : cell
            )
            .join(",")
        )
        .join("\r\n") + "\r\n";
    downloadBlob(
      new Blob([csv], { type: "text/csv;charset=utf-8" }),
      name + ".csv"
    );
  };

  return (
    <>
      {currency && (
        <div className="unit-disclosure text-warning">
          <CircleAlert size={16} aria-hidden="true" />
          {t("exampleRates")}
        </div>
      )}
      <div className="unit-area surface" data-text={text}>
        <div className="unit-fields">
          <section
            id={text ? undefined : "panel-input"}
            tabIndex={text ? undefined : -1}
            aria-label={t("amount")}
            className="unit-side focus-visible:ring-ring scroll-mt-20 focus-visible:ring-2"
          >
            {pick("from")}
            {!text && (
              <>
                <div className="unit-title">
                  <label htmlFor="unit-amount">{t("amount")}</label>
                  {onLoadSample && (
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={entry("loadSampleAriaLabel")}
                      disabled={!ready}
                      onClick={onLoadSample}
                    >
                      <BookOpen aria-hidden="true" />
                      {entry("sampleButton")}
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="unit-icon"
                    title={entry("clearAriaLabel")}
                    aria-label={entry("clearAriaLabel")}
                    disabled={!input}
                    onClick={() => {
                      onChange("");
                      document.getElementById("unit-amount")?.focus();
                    }}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
                <div className="unit-input">
                  <textarea
                    disabled={!ready}
                    aria-invalid={!!error}
                    aria-describedby={error ? "unit-error" : undefined}
                    id="unit-amount"
                    rows={1}
                    inputMode={
                      id === "math/temperature-converter" ? "text" : "decimal"
                    }
                    spellCheck={false}
                    autoCorrect="off"
                    autoCapitalize="none"
                    autoComplete="off"
                    placeholder={t("placeholder")}
                    value={input}
                    onChange={(event) => onChange(event.target.value)}
                  />
                  <span>{from.symbol}</span>
                </div>
              </>
            )}
          </section>
          {swap}
          <section
            id={text ? undefined : "panel-output"}
            tabIndex={text ? undefined : -1}
            aria-label={t("result")}
            className="unit-side focus-visible:ring-ring scroll-mt-20 focus-visible:ring-2"
          >
            {pick("to")}
            {!text && (
              <>
                <div className="unit-title">
                  <span>{t("result")}</span>
                  {value && result && (
                    <>
                      <DownloadButton
                        content={result.output}
                        filename={name + ".txt"}
                        className="unit-icon"
                      />
                      <CopyButton
                        label={out("copy")}
                        ariaLabel={t("copyUnit", { unit: to.symbol })}
                        value={result.output}
                        size="sm"
                        onCopy={onCopy}
                      />
                    </>
                  )}
                </div>
                <div role="status" aria-atomic="true">
                  {error ? (
                    <p className="output-status-error" id="unit-error">
                      {error}
                    </p>
                  ) : value ? (
                    <div className="unit-result output-status-success">
                      {rounded(to.value) && (
                        <span
                          title={t("rounded")}
                          aria-label={t("rounded")}
                          role="img"
                        >
                          ≈
                        </span>
                      )}
                      <strong data-testid="unit-number">{value}</strong>
                      <span>{to.symbol}</span>
                    </div>
                  ) : (
                    <div
                      className="unit-result text-muted-foreground"
                      aria-hidden="true"
                    >
                      —
                    </div>
                  )}
                </div>
              </>
            )}
          </section>
        </div>
        <div className="unit-pairs" role="group" aria-label={t("presets")}>
          <span>{t("presets")}</span>
          {pairs.map(([a, b]) => (
            <button
              key={a.value + "-" + b.value}
              type="button"
              aria-pressed={from.value === a.value && to.value === b.value}
              disabled={!ready}
              onClick={() => select(a.value, b.value)}
            >
              {a.symbol}
              <ArrowRight size={14} aria-hidden="true" />
              {b.symbol}
            </button>
          ))}
          {!!digitOptions?.length && (
            <label className="unit-digits">
              {t("digits")}
              <select
                id="unit-digits"
                disabled={!ready}
                value={digits}
                onChange={(event) =>
                  onOptionsChange({ ...options, digits: event.target.value })
                }
              >
                {digitOptions.map((val) => (
                  <option key={String(val)} value={String(val)}>
                    {val === "auto" ? shell("auto") : String(val)}
                  </option>
                ))}
              </select>
            </label>
          )}
          <Button
            variant="ghost"
            size="icon"
            className="unit-icon"
            aria-label={shell("resetAriaLabel")}
            title={shell("resetToDefaults")}
            onClick={onReset}
            disabled={!changed}
          >
            <RotateCcw aria-hidden="true" />
          </Button>
        </div>
      </div>
      {text
        ? children
        : result &&
          value && (
            <section aria-labelledby="equivalent-units" className="unit-list">
              <div className="flex items-center justify-between gap-2">
                <h2 id="equivalent-units" className="text-base font-semibold">
                  {t("equivalents")}
                </h2>
                <Button variant="outline" size="sm" onClick={exportTable}>
                  <Download aria-hidden="true" />
                  CSV
                </Button>
              </div>
              <ul>
                {choices.map((item) => (
                  <li key={item.value} data-active={item.value === to.value}>
                    <button
                      type="button"
                      aria-pressed={to.value === item.value}
                      aria-label={t("choose", { unit: item.name })}
                      onClick={() => {
                        select(from.value, item.value);
                        const panel = document.getElementById("panel-output");
                        if (panel && panel.getBoundingClientRect().top < 64) {
                          panel.focus({ preventScroll: true });
                          panel.scrollIntoView({ block: "center" });
                        }
                      }}
                    >
                      <span className="unit-name">
                        <b>{item.symbol}</b>{" "}
                        {item.name !== item.symbol && item.name}{" "}
                        {item.value === to.value && (
                          <Check size={14} aria-hidden="true" />
                        )}
                      </span>
                      <span className="unit-equivalent">
                        {rounded(item.value) && (
                          <span title={t("rounded")}>≈ </span>
                        )}
                        {result.conversions[item.value]}
                      </span>
                    </button>
                    <CopyButton
                      value={unitValue(item.value)}
                      ariaLabel={t("copyUnit", { unit: item.name })}
                      size="sm"
                      onCopy={onCopy}
                    />
                  </li>
                ))}
              </ul>
            </section>
          )}
    </>
  );
}
