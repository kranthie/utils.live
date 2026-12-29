"use client";

import { useLocale, useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useHydrated } from "@/hooks/use-hydrated";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import type { Holiday } from "./calendar-list";

export function HolidayFields({
  values,
  onChange,
  holidays,
  month,
  choose,
  now,
}: {
  values: Record<string, unknown>;
  onChange: (values: Record<string, unknown>) => void;
  holidays?: Holiday[];
  month?: string;
  choose: (month?: string) => void;
  now: number;
}): React.ReactElement {
  const t = useTranslations("tools.calendar");
  const locale = useLocale();
  const ready = useHydrated();
  const current =
    typeof values.year === "number" || typeof values.year === "string"
      ? values.year
      : now;
  const year = Number(current);
  const valid = Number.isInteger(year) && year >= 1900 && year <= 2100;
  const region = values.country ?? "us";
  const changeYear = (next: number | string): void =>
    onChange({ ...values, year: next });
  const monthName = new Intl.DateTimeFormat(locale, {
    month: "long",
    timeZone: "UTC",
  });
  const shortName = new Intl.DateTimeFormat(locale, {
    month: "short",
    timeZone: "UTC",
  });
  return (
    <fieldset
      disabled={!ready}
      className="min-w-0 space-y-4"
      aria-label={t("region")}
    >
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-0 grow basis-48 space-y-1">
          <label htmlFor="gen-year" className="tool-field-label">
            {t("year")}
          </label>
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="shrink-0"
              aria-label={t("back")}
              disabled={!valid || year <= 1900}
              onClick={() => changeYear(year - 1)}
            >
              <ChevronLeft aria-hidden />
            </Button>
            <Input
              type="number"
              id="gen-year"
              className="min-h-10 min-w-20 text-center font-mono text-base tabular-nums"
              min={1900}
              max={2100}
              step={1}
              aria-invalid={!valid}
              value={current}
              onChange={(e) =>
                changeYear(e.target.value === "" ? "" : Number(e.target.value))
              }
            />
            <Button
              type="button"
              variant="outline"
              size="icon"
              className="shrink-0"
              aria-label={t("forward")}
              disabled={!valid || year >= 2100}
              onClick={() => changeYear(year + 1)}
            >
              <ChevronRight aria-hidden />
            </Button>
          </div>
        </div>
        <Button
          type="button"
          variant="outline"
          className="min-h-10 grow px-2.5"
          onClick={() => changeYear(now)}
        >
          {t("now")}
        </Button>
      </div>
      <div
        role="group"
        aria-label={t("region")}
        className="bg-muted grid grid-cols-2 gap-1 rounded-xl border p-1"
      >
        {(["us", "international"] as const).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={region === key}
            className="text-muted-foreground hover:text-foreground aria-pressed:bg-card aria-pressed:text-primary min-h-10 cursor-pointer rounded-lg px-1 text-sm font-medium wrap-anywhere aria-pressed:shadow-xs"
            onClick={() => onChange({ ...values, country: key })}
          >
            {t(key)}
          </button>
        ))}
      </div>
      <div>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-1">
          <h2 className="text-sm font-semibold">{t("months")}</h2>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!month}
            onClick={() => choose()}
          >
            {t("all")}
          </Button>
        </div>
        <div className="grid grid-cols-3 gap-1.5 @min-[23rem]:grid-cols-4 @min-[23rem]:gap-2">
          {Array.from({ length: 12 }, (_, i) => {
            const num = String(i + 1).padStart(2, "0");
            const display = new Date(Date.UTC(2000, i, 1));
            const events =
              holidays?.filter((row) => row.date.slice(5, 7) === num) ?? [];
            const days = events
              .map((row) => String(Number(row.date.slice(-2))))
              .join(", ");
            const title = monthName.format(display);
            return (
              <button
                type="button"
                key={num}
                aria-label={title + (days ? " " + days : "")}
                title={events.map((row) => row.name).join(", ") || title}
                disabled={!events.length}
                aria-pressed={num === month}
                onClick={() => choose(month === num ? undefined : num)}
                className="bg-card enabled:hover:border-primary aria-pressed:border-primary aria-pressed:bg-primary/10 flex min-h-14 cursor-pointer flex-col justify-center rounded-lg border px-2 text-start disabled:cursor-default disabled:bg-transparent @min-[23rem]:min-h-16 @min-[23rem]:px-3"
              >
                <span
                  className={
                    days
                      ? "text-sm font-medium"
                      : "text-muted-foreground text-sm"
                  }
                >
                  {shortName.format(display)}
                </span>
                <span
                  className={
                    days
                      ? "text-primary font-mono text-xs"
                      : "text-muted-foreground text-xs"
                  }
                >
                  {days || "—"}
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <p className="text-muted-foreground text-xs leading-relaxed">
        {t("summary")}
      </p>
    </fieldset>
  );
}
