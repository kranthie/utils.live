export type TimeInputKind =
  | "instant"
  | "timestamp"
  | "day"
  | "month"
  | "year"
  | "time"
  | "zone";

export function timeInputKind(id: string): TimeInputKind | undefined {
  switch (id) {
    case "datetime/unix-timestamp":
    case "datetime/epoch-converter":
      return "timestamp";
    case "datetime/timezone-converter":
    case "datetime/utc-converter":
      return "zone";
    case "datetime/date-parser":
    case "datetime/date-formatter":
    case "datetime/iso8601-converter":
    case "datetime/rfc2822-converter":
    case "datetime/excel-date-converter":
    case "datetime/relative-time":
    case "datetime/countdown-calculator":
    case "datetime/date-add-subtract":
      return "instant";
    case "datetime/julian-day-converter":
    case "datetime/date-to-words":
    case "datetime/week-number":
    case "datetime/quarter-calculator":
    case "datetime/day-of-year":
      return "day";
    case "datetime/leap-year-checker":
      return "year";
    case "datetime/days-in-month":
      return "month";
    case "datetime/time-parser":
    case "datetime/time-12h-24h-converter":
      return "time";
  }
}

export function timeResults(id: string): boolean {
  switch (id) {
    case "datetime/date-to-words":
    case "datetime/unix-timestamp":
    case "datetime/epoch-converter":
    case "datetime/timezone-converter":
    case "datetime/utc-converter":
    case "datetime/iso8601-converter":
    case "datetime/rfc2822-converter":
    case "datetime/time-parser":
    case "datetime/time-12h-24h-converter":
    case "datetime/excel-date-converter":
    case "datetime/julian-day-converter":
      return true;
    default:
      return false;
  }
}

export function zoneName(name: unknown, fallback = "America/New_York"): string {
  return typeof name === "string" ? name : fallback;
}

export function sourceZone(
  id: string,
  options: Record<string, unknown>
): string {
  if (id === "datetime/timezone-converter")
    return zoneName(options.fromTimezone, "UTC");
  if (id === "datetime/utc-converter" && options.direction !== "from-utc")
    return zoneName(options.timezone);
  return "UTC";
}

// Transform the picker value at the point of insertion. Keep the text
// editor free to accept offsets and sub-millisecond values verbatim.
export function insertInstant(iso: string, unit: unknown): string {
  const ms = Date.parse(iso);
  if (!Number.isFinite(ms)) throw new Error("Invalid calendar date");
  switch (unit) {
    case "seconds":
      return String(ms / 1000);
    case "milliseconds":
      return String(ms);
    case "microseconds":
      return String(BigInt(ms) * 1000n);
    case "nanoseconds":
      return String(BigInt(ms) * 1000000n);
    default:
      return iso;
  }
}

export function nowValue(
  kind: TimeInputKind,
  unit: unknown,
  now: Date
): string {
  const iso = now.toISOString();
  switch (kind) {
    case "day":
      return iso.slice(0, 10);
    case "month":
      return iso.slice(0, 7);
    case "year":
      return iso.slice(0, 4);
    case "time":
      return iso.slice(11, 19);
    case "timestamp":
      return insertInstant(iso, unit);
    default:
      return iso;
  }
}

export function supportedZones(): string[] {
  const local = new Intl.DateTimeFormat().resolvedOptions().timeZone;
  return Array.from(
    new Set([
      "UTC",
      ...(local ? [local] : []),
      ...(Intl.supportedValuesOf?.("timeZone") ?? [
        "America/New_York",
        "America/Los_Angeles",
        "Europe/London",
        "Europe/Paris",
        "Asia/Kolkata",
        "Asia/Tokyo",
        "Australia/Sydney",
      ]),
    ])
  );
}
