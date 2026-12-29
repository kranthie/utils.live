"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

// A small, bounded illustration. The answer comes from the checker. Changing
// the group size only changes how we arrange this many items.
function Groups({
  value,
  start,
}: {
  value: number;
  start: number;
}): React.ReactElement {
  const t = useTranslations("tools.primeWorkspace");
  const [size, setSize] = useState(start);
  const count = Math.floor(value / size);
  const remaining = value % size;
  return (
    <div className="mt-5 space-y-3 border-t pt-3">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <span id="group-size" className="text-sm font-medium">
          {t("size")}
        </span>
        <div
          role="group"
          aria-labelledby="group-size"
          className="bg-canvas flex max-w-full flex-wrap items-center rounded-lg border"
        >
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label={t("smaller")}
            disabled={size <= 2}
            className="size-11 md:size-9"
            onClick={() => setSize(size - 1)}
          >
            <Minus aria-hidden />
          </Button>
          <span className="min-w-6 text-center font-mono text-sm tabular-nums">
            {size}
          </span>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            aria-label={t("larger")}
            disabled={size >= Math.min(12, value - 1)}
            className="size-11 md:size-9"
            onClick={() => setSize(size + 1)}
          >
            <Plus aria-hidden />
          </Button>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5" aria-hidden="true">
        {Array.from({ length: count + (remaining ? 1 : 0) }, (_, i) => (
          <span
            key={i}
            className={cn(
              "inline-flex max-w-full flex-wrap items-center gap-0.5 rounded border p-1",
              i < count
                ? "bg-accent text-primary border-transparent"
                : "border-foreground bg-canvas text-foreground border-dashed"
            )}
          >
            {Array.from({ length: i < count ? size : remaining }, (_, j) => (
              <span key={j} className="size-1.5 rounded-full bg-current" />
            ))}
          </span>
        ))}
      </div>
      <p className="text-muted-foreground text-sm" role="status">
        {t("grouping", { count, size, remaining })}
      </p>
    </div>
  );
}

export function PrimeCheck({
  value,
  factor,
}: {
  value: number;
  factor?: number;
}): React.ReactElement {
  const t = useTranslations("tools.primeWorkspace");
  const limit = Math.floor(Math.sqrt(Math.max(0, value)));
  const neither = value < 2;
  return (
    <section
      className="h-full min-w-0 overflow-y-auto px-3 py-4 wrap-anywhere md:px-4"
      aria-label={t("why")}
      tabIndex={0}
    >
      <h2 className="text-xl leading-tight font-semibold tracking-tight md:text-2xl">
        {t(neither ? "neither" : factor ? "composite" : "prime", {
          value: String(value),
        })}
      </h2>
      {factor && (
        <p className="text-primary mt-3 font-mono text-lg font-medium tabular-nums">
          {value} = {factor} × {value / factor}
        </p>
      )}
      <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
        {neither
          ? t("rule")
          : factor
            ? t("pair", { factor: String(factor), value: String(value) })
            : limit < 3
              ? t("only", { value: String(value) })
              : t("proof", { value: String(value), limit: String(limit) })}
      </p>
      {value >= 4 && value <= 144 && (
        <Groups key={value} value={value} start={factor ?? limit} />
      )}
    </section>
  );
}

export function PrimeNumberField({
  value,
  onChange,
  disabled,
  error,
}: {
  value: string;
  onChange: (value: string) => void;
  disabled: boolean;
  error?: string;
}): React.ReactElement {
  const t = useTranslations("tools.primeWorkspace");
  const integer = /^[+-]?\d+$/.test(value.trim()) ? Number(value) : NaN;
  function step(direction: 1 | -1): React.ReactElement {
    const next = integer + direction;
    const label = direction === 1 ? t("next") : t("previous");
    return (
      <Button
        size="sm"
        type="button"
        className="min-h-11 min-w-14 px-2 font-mono md:min-h-9"
        variant="outline"
        title={label}
        aria-label={label}
        disabled={
          disabled ||
          !Number.isSafeInteger(integer) ||
          !Number.isSafeInteger(next)
        }
        onClick={() => onChange(String(next))}
      >
        {direction === 1 ? "+1" : "−1"}
      </Button>
    );
  }
  return (
    <div className="min-w-0 space-y-2 md:space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor="check-number" className="block text-sm font-medium">
          {t("number")}
        </label>
        <div className="flex flex-wrap gap-1.5">
          {step(-1)}
          {step(1)}
        </div>
      </div>
      {/* A single-line input would silently turn pasted rows like 9 and 1 into 91. */}
      <Textarea
        id="check-number"
        inputMode="numeric"
        rows={1}
        spellCheck={false}
        autoComplete="off"
        value={value}
        placeholder="97"
        onChange={(event) => onChange(event.currentTarget.value)}
        disabled={disabled}
        aria-invalid={!!error}
        aria-describedby={error ? "check-error" : undefined}
        className="bg-muted field-sizing-content max-h-28 min-h-12 min-w-0 resize-none rounded-xl font-mono text-xl leading-8 md:text-xl"
      />
      {error && (
        <p id="check-error" className="text-destructive text-sm wrap-anywhere">
          {error}
        </p>
      )}
      <div
        className="flex flex-wrap items-center gap-1.5"
        role="group"
        aria-label={t("samples")}
      >
        <span className="text-muted-foreground mr-1 text-sm">{t("try")}</span>
        {["2", "49", "91", "97"].map((example) => (
          <Button
            key={example}
            type="button"
            variant={value === example ? "secondary" : "outline"}
            size="sm"
            className="min-h-11 min-w-11 px-2 font-mono md:min-h-9"
            disabled={
              disabled || (!!value.trim() && !Number.isSafeInteger(integer))
            }
            onClick={() => onChange(example)}
          >
            {example}
          </Button>
        ))}
      </div>
      <p className="text-muted-foreground hidden border-t pt-3 text-sm leading-relaxed md:block">
        {t("rule")}
      </p>
    </div>
  );
}
