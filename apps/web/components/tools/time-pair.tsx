"use client";

import { useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useHydrated } from "@/hooks/use-hydrated";
import { Button } from "@/components/ui/button";
import { DualInputLayout } from "./dual-input-layout";
import "@/styles/time.css";

function wholeDate(value: string): boolean {
  if (!value) return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith("0000"))
    return false;
  const date = new Date(value);
  return (
    Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
  );
}

/** Leave non-calendar drafts intact, including times, offsets and pasted numbers. */
export function TimePair({
  duration,
  values,
  labels,
  onFirstChange,
  onSecondChange,
  revision,
}: {
  duration: boolean;
  values: [string, string];
  labels: [string, string];
  onFirstChange: (value: string) => void;
  onSecondChange: (value: string) => void;
  revision: number;
}): React.ReactElement {
  const ready = useHydrated();
  const t = useTranslations("tools.clock");
  const [advanced, setAdvanced] = useState(false);
  const fits = duration
    ? values.every((value) => !/\r|\n/.test(value))
    : values.every(wholeDate);
  const raw = advanced || !fits;
  const field = (side: 0 | 1): React.ReactElement => (
    <label className="grid min-w-0 flex-1 gap-1.5 text-sm font-medium">
      {duration ? labels[side] : t(side ? "end" : "start")}
      <input
        type={duration ? "text" : "date"}
        className="time-field font-mono"
        placeholder={duration ? "HH:MM:SS" : undefined}
        min={duration ? undefined : "0001-01-01"}
        max={duration ? undefined : "9999-12-31"}
        value={values[side]}
        disabled={!ready}
        autoComplete="off"
        spellCheck={false}
        onChange={(e) =>
          (side ? onSecondChange : onFirstChange)(e.target.value)
        }
      />
    </label>
  );
  return (
    <section
      id="panel-input"
      tabIndex={-1}
      aria-label={labels.join(" / ")}
      className="bg-card grid min-w-0 scroll-mt-20 gap-3 rounded-xl border p-3 sm:p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="form-toggle"
          role="group"
          aria-label={labels.join(" / ")}
        >
          <button
            type="button"
            aria-pressed={!raw}
            onClick={() => setAdvanced(false)}
            disabled={!ready || !fits}
          >
            {duration ? "HH:MM:SS" : t("date")}
          </button>
          <button
            type="button"
            aria-pressed={raw}
            onClick={() => setAdvanced(true)}
            disabled={!ready}
          >
            {t("raw")}
          </button>
        </div>
        <span className="text-muted-foreground font-mono text-xs">
          {duration ? "HH:MM:SS · MM:SS · s" : "YYYY-MM-DD · UTC"}
        </span>
      </div>
      {raw ? (
        <div className="h-[275px] min-w-0">
          <DualInputLayout
            revision={revision}
            originalLabel={labels[0]}
            modifiedLabel={labels[1]}
            originalValue={values[0]}
            modifiedValue={values[1]}
            onOriginalChange={onFirstChange}
            onModifiedChange={onSecondChange}
          />
        </div>
      ) : (
        <div className="flex min-w-0 flex-col gap-2 sm:flex-row sm:items-end sm:gap-4">
          {field(0)}
          <Button
            type="button"
            variant="outline"
            className="size-11 self-center sm:size-10 sm:self-end"
            aria-label="Swap original and modified"
            onClick={() => {
              onFirstChange(values[1]);
              onSecondChange(values[0]);
            }}
            disabled={!ready || values[0] === values[1]}
          >
            <ArrowLeftRight size={16} className="rotate-90 sm:rotate-0" />
          </Button>
          {field(1)}
        </div>
      )}
    </section>
  );
}
