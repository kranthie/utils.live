"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { CopyButton } from "@/components/shared/copy-button";
import { supportedZones, zoneName } from "@/lib/tools/time-workspace";
import "@/styles/time.css";

interface Instant {
  iso: string;
  interpretation: string;
  seconds: string;
  milliseconds: string;
  microseconds: string;
  nanoseconds: string;
}

type Row = [string, unknown];

function TimeRow({
  name,
  value,
}: {
  name: string;
  value: string;
}): React.ReactElement {
  const t = useTranslations("tools.clock");
  return (
    <div className="time-row">
      <dt>{name}</dt>
      <dd>{value}</dd>
      <dd className="time-copy">
        <CopyButton
          value={value}
          ariaLabel={t("copy", { name })}
          size="sm"
          className="size-11 border-transparent bg-transparent p-0 md:size-9"
        />
      </dd>
    </div>
  );
}

function LocalTime({
  instant,
  zone,
  chooseZone,
}: {
  instant: Instant;
  zone: string;
  chooseZone: (zone: string) => void;
}): React.ReactElement {
  const t = useTranslations("tools.clock");
  const zones = useMemo(() => supportedZones(), []);
  const name =
    zone || new Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  const fraction = /\.(\d+)Z$/.exec(instant.iso)?.[1] ?? "";
  // Date supports milliseconds. Retain the original fractional string and
  // use Intl only for the civil components and offset at this instant.
  const date = new Date(instant.iso.replace(/\.\d+Z$/, ".000Z"));
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: name,
    timeZoneName: "longOffset",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hourCycle: "h23",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    ...(date.getUTCFullYear() <= 1 ? { era: "short" } : {}),
  });
  const local = formatter
    .formatToParts(date)
    .map(({ type, value }) =>
      type === "second" && fraction ? value + "." + fraction : value
    )
    .join("");
  return (
    <div className="bg-muted/30 border-b">
      <label className="flex flex-wrap items-center justify-between gap-2 px-3 pt-3 text-xs font-medium sm:px-4">
        {t("zone")}
        <select
          className="time-zone flex-1"
          value={name}
          onChange={(e) => chooseZone(e.target.value)}
        >
          {zones.map((value) => (
            <option key={value} value={value}>
              {value.replaceAll("_", " ")}
            </option>
          ))}
        </select>
      </label>
      <dl>
        <TimeRow name={name} value={local} />
      </dl>
    </div>
  );
}

function values(
  id: string,
  data: Record<string, unknown>,
  options: Record<string, unknown>
): Row[] {
  switch (id) {
    case "datetime/timezone-converter":
      return [
        ["From · " + zoneName(options.fromTimezone, "UTC"), data.from],
        ["To · " + zoneName(options.toTimezone), data.to],
        ["ISO 8601", data.iso],
      ];
    case "datetime/utc-converter":
      return [
        ["ISO 8601", data.iso],
        ["UTC", data.utc],
        ["Local · " + zoneName(options.timezone), data.local],
      ];
    case "datetime/iso8601-converter":
      return [
        ["ISO 8601", data.full],
        ["Date", data.dateOnly],
        ["Date and time", data.dateTime],
        ["Week", data.week],
        ["Ordinal", data.ordinal],
      ];
    case "datetime/rfc2822-converter":
      return [
        ["RFC 2822", data.rfc2822],
        ["ISO 8601", data.iso],
      ];
    case "datetime/time-12h-24h-converter":
      return [
        ["24 h", data.time24],
        ["12 h", data.time12],
      ];
    case "datetime/time-parser":
      return [
        ["24 h", data.formatted24],
        ["12 h", data.formatted12],
        [
          "Seconds since midnight",
          Number(data.hours24) * 3600 +
            Number(data.minutes) * 60 +
            Number(data.seconds),
        ],
      ];
    case "datetime/excel-date-converter":
      return [
        ["Excel serial", data.excelSerial],
        ["ISO 8601", data.iso],
      ];
    case "datetime/julian-day-converter":
      return [
        ["Julian day number", data.julianDay],
        ["ISO 8601", data.iso],
      ];
    case "datetime/date-difference":
      return [
        ["Days", data.days],
        ["Weeks", data.weeks],
        ["Months (approx.)", data.months],
        ["Years (approx.)", data.years],
        ["Hours", data.hours],
        ["Minutes", data.minutes],
        ["Seconds", data.seconds],
      ];
    case "datetime/workdays-calculator":
      return [
        [
          "Result",
          options.excludeWeekends === false
            ? data.totalDays
            : data.businessDays,
        ],
        ["Business days", data.businessDays],
        ["Weekend days", data.weekends],
        ["Total days", data.totalDays],
      ];
    case "datetime/duration-calculator":
      return [
        ["Duration", data.resultFormatted],
        ["Total seconds", data.exactSeconds],
      ];
    default:
      return [];
  }
}

export function TimeValues({
  id,
  data,
  options,
  zone = "",
  chooseZone,
}: {
  id: string;
  data: Record<string, unknown>;
  options: Record<string, unknown>;
  zone?: string;
  chooseZone?: (zone: string) => void;
}): React.ReactElement {
  const t = useTranslations("tools.clock");
  const instant = data.instant as Instant | undefined;
  const written = id === "datetime/date-to-words";
  const rows: Row[] = written
    ? [
        [t("utcDate"), data.utcDate],
        [t("formal"), data.formal],
        [t("monthFirst"), data.monthFirst],
        [t("dayFirst"), data.dayFirst],
      ]
    : instant
      ? [
          ["ISO 8601", instant.iso],
          ["Seconds", instant.seconds],
          ["Milliseconds", instant.milliseconds],
          ["Microseconds", instant.microseconds],
          ["Nanoseconds", instant.nanoseconds],
          ["UTC", data.utc],
          ["Local", data.local],
          ["Excel serial", data.excelSerial],
          ["Julian day", data.julianDay],
        ]
      : values(id, data, options);
  const note = written
    ? typeof data.interpretation === "string"
      ? data.interpretation
      : undefined
    : (instant?.interpretation ??
      (id === "datetime/workdays-calculator"
        ? t("weekdays")
        : id === "datetime/date-difference"
          ? t("elapsed") + " · UTC"
          : id === "datetime/duration-calculator"
            ? String(data.original) +
              (options.operation === "subtract" ? " − " : " + ") +
              String(data.modified)
            : undefined));
  return (
    <div
      className="time-values h-full min-h-0 overflow-auto wrap-anywhere"
      tabIndex={0}
      role="region"
      aria-label={t("values")}
    >
      {note && (
        <p className="bg-muted/25 text-muted-foreground border-b px-3 py-2 text-[13px] leading-relaxed sm:px-4">
          {note}
        </p>
      )}
      {instant && chooseZone && (
        <LocalTime instant={instant} zone={zone} chooseZone={chooseZone} />
      )}
      <dl className={written ? "time-words" : undefined}>
        {rows.map(
          ([name, value]) =>
            (typeof value === "string" || typeof value === "number") && (
              <TimeRow key={name} name={name} value={String(value)} />
            )
        )}
      </dl>
    </div>
  );
}
