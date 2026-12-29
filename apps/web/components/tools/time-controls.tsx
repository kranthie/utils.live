"use client";

import { useState, useId } from "react";
import { Clock3, CalendarDays, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useIsMobile } from "@/hooks/use-media-query";
import { useHydrated } from "@/hooks/use-hydrated";
import {
  insertInstant,
  nowValue,
  sourceZone,
  type TimeInputKind,
} from "@/lib/tools/time-workspace";
import "@/styles/time.css";

export function TimeControls({
  kind,
  options,
  id,
  input,
  utcDay,
  onChange,
}: {
  kind: TimeInputKind;
  options: Record<string, unknown>;
  id: string;
  input: string;
  utcDay?: string;
  onChange: (value: string) => void;
}): React.ReactElement {
  const ready = useHydrated();
  const [expanded, setExpanded] = useState(false);
  const pickerId = useId();
  const compact = useIsMobile();
  const t = useTranslations("tools.clock");
  const [undo, setUndo] = useState<{ before: string; after: string }>();
  const picked = kind === "instant" || kind === "timestamp" || kind === "zone";
  const clock = kind === "time";
  const today = !picked && !clock;
  const zone = sourceZone(id, options);
  const unit = options.inputUnit;
  // Reflect the interpreted date until a visitor starts editing the picker.
  // A late result must never replace a pending calendar choice.
  const [draft, setDate] = useState<string>();
  const date =
    draft ??
    (utcDay && /^\d{4}-\d{2}-\d{2}$/.test(utcDay) && !utcDay.startsWith("0000")
      ? utcDay
      : "");
  const [time, setTime] = useState("00:00:00");
  function replace(value: string): void {
    if (id === "datetime/date-to-words") setDate(undefined);
    if (value === input) return;
    setUndo({ before: input, after: value });
    onChange(value);
  }
  const validDate =
    kind === "year"
      ? /^\d{4}$/.test(date)
      : kind === "month"
        ? /^\d{4}-(0[1-9]|1[0-2])$/.test(date)
        : /^[0-9]{4}-\d\d-\d\d$/.test(date);
  const valid = (clock || validDate) && (today || Boolean(time));
  function insert(): void {
    if (!valid) return;
    if (clock) return replace(time);
    if (!picked) return replace(date);
    const wall = date + "T" + time;
    if (kind === "zone") return replace(wall);
    replace(insertInstant(wall + "Z", unit));
  }
  const dateType =
    kind === "year" ? "number" : kind === "month" ? "month" : "date";
  return (
    <div className="time-controls">
      <div className="flex min-w-0 flex-wrap items-center gap-x-2">
        <button
          type="button"
          className="time-link"
          disabled={!ready}
          onClick={() => replace(nowValue(kind, unit, new Date()))}
        >
          <Clock3 size={15} />
          {today ? t("today") : t("now")}
          {(today || clock) && " · UTC"}
        </button>
        {kind === "timestamp" && (
          <button
            type="button"
            className="time-link"
            disabled={!ready}
            onClick={() => replace("0")}
          >
            Unix epoch
          </button>
        )}
        {compact && (
          <button
            type="button"
            disabled={!ready}
            aria-controls={pickerId}
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
            className="time-link"
            aria-label={t("choose")}
          >
            <CalendarDays size={15} />
            {clock ? t("hours") : t("date")}
          </button>
        )}
        {undo && input === undo.after && (
          <button
            type="button"
            className="time-link ml-auto"
            onClick={() => {
              onChange(undo.before);
              setUndo(undefined);
            }}
          >
            <Undo2 size={14} />
            {t("undo")}
          </button>
        )}
      </div>
      <div id={pickerId} hidden={compact && !expanded}>
        <form
          className="time-picker"
          aria-label={t("choose")}
          onSubmit={(e) => {
            e.preventDefault();
            insert();
            if (compact) setExpanded(false);
          }}
        >
          {!clock && (
            <label>
              <span>
                <CalendarDays size={14} aria-hidden="true" />
                {kind === "month"
                  ? "YYYY-MM"
                  : kind === "year"
                    ? "YYYY"
                    : t("date")}
              </span>
              <input
                type={dateType}
                value={date}
                max={
                  kind === "year"
                    ? "9999"
                    : kind === "month"
                      ? "9999-12"
                      : "9999-12-31"
                }
                min={
                  kind === "year"
                    ? "1"
                    : kind === "month"
                      ? "0001-01"
                      : "0001-01-01"
                }
                required
                disabled={!ready}
                onChange={(e) => setDate(e.target.value)}
              />
            </label>
          )}
          {(clock || picked) && (
            <label>
              <span>
                {t("hours")}
                {picked && kind !== "zone" ? " · UTC" : ""}
              </span>
              <input
                type="time"
                step="1"
                disabled={!ready}
                required
                value={time}
                onChange={(e) => setTime(e.target.value)}
              />
            </label>
          )}
          <button
            disabled={
              !valid ||
              !ready ||
              (id === "datetime/date-to-words" && date === input)
            }
            type="submit"
          >
            {t("use")}
          </button>
        </form>
      </div>
      {kind === "zone" && (
        <p className="text-muted-foreground mt-2 text-xs leading-relaxed wrap-anywhere">
          {t("measured")} · <strong>{zone}</strong>
        </p>
      )}
    </div>
  );
}
