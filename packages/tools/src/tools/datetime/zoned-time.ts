import { offsetAt } from "./timezone-offset";

export class LocalTimeError extends Error {}

export interface SourceZone {
  zone: string;
  occurrence: "ask" | "earlier" | "later";
}

/** An explicit offset identifies an instant. Without a supplied source zone,
 * date-only labels stay at midnight UTC and ISO clock readings use local time.
 * Resolve those clock readings explicitly so DST cannot move a meeting. */
export function calendarMillis(value: string, source?: SourceZone): number {
  const iso =
    /^([+-]\d{6}-\d{2}-\d{2}|\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?))?$/i.exec(
      value
    );
  if (!source && !iso?.[2]) return Date.parse(value);
  if (
    /(?:Z|[+-]\d{2}:?\d{2}|\b(?:UTC|GMT|[ECMP][DS]T))(?:\s*\([^)]*\))?$/i.test(
      value
    )
  )
    return Date.parse(value);

  const zone = source?.zone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;
  const occurrence = source?.occurrence ?? "ask";
  const wall = Date.parse(
    iso ? iso[1] + "T" + (iso[2] ?? "00:00") + "Z" : value + " UTC"
  );
  if (!Number.isFinite(wall) || (source && iso?.[2]?.startsWith("24:")))
    throw new Error(
      "Enter a valid date and time, for example 2026-01-15T09:00."
    );
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    timeZoneName: "longOffset",
  });
  // Probe both sides of nearby clock changes, then verify each candidate against the zone.
  const day = 86_400_000;
  const supported = (ms: number): boolean =>
    Math.abs(ms) <= 8_640_000_000_000_000;
  const offsets = new Set(
    [wall - day, wall, wall + day]
      .filter(supported)
      .map((time) => offsetAt(format, time))
  );
  const instants = [...offsets]
    .map((offset) => wall - offset)
    .filter(supported)
    .filter((time) => time + offsetAt(format, time) === wall)
    .sort((a, b) => a - b);
  if (!instants.length)
    throw new LocalTimeError(
      `This local time does not exist in ${zone} because the clock moved forward.`
    );
  if (instants.length > 1 && occurrence === "ask") {
    throw new LocalTimeError(
      `This local time occurs twice in ${zone}. ${source ? "Select the earlier or later occurrence, or include a UTC offset." : "Include a UTC offset."}`
    );
  }
  return (occurrence === "later" ? instants.at(-1) : instants[0])!;
}
