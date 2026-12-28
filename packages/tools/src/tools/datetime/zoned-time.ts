import { offsetAt } from "./timezone-offset";
import { validateDatePart } from "./calendar-date";

export function parseZonedTime(
  value: string,
  zone: string,
  occurrence: "ask" | "earlier" | "later"
): Date {
  if (/^[+-]?\d+(?:\.\d+)?$/.test(value)) {
    const timestamp = Number(value);
    return new Date(
      Math.abs(timestamp) < 4102444800 ? timestamp * 1000 : timestamp
    );
  }

  validateDatePart(value);
  // An explicit offset already identifies the instant. An offset-free time needs the source zone.
  if (
    /(?:Z|[+-]\d{2}:?\d{2}|\b(?:UTC|GMT|[ECMP][DS]T))(?:\s*\([^)]*\))?$/i.test(
      value
    )
  ) {
    return new Date(value);
  }

  const iso =
    /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?))?$/i.exec(
      value
    );
  const wall = Date.parse(
    iso ? `${iso[1]}T${iso[2] ?? "00:00"}Z` : `${value} UTC`
  );
  if (
    !Number.isFinite(wall) ||
    (iso && new Date(wall).toISOString().slice(0, 10) !== iso[1])
  ) {
    throw new Error(
      "Enter a valid date and time, for example 2026-01-15T09:00."
    );
  }
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    timeZoneName: "longOffset",
  });
  // Probe both sides of nearby clock changes, then verify each candidate against the zone.
  const day = 86_400_000;
  const offsets = new Set([
    offsetAt(format, wall - day),
    offsetAt(format, wall),
    offsetAt(format, wall + day),
  ]);
  const instants = [...offsets]
    .map((offset) => wall - offset)
    .filter((time) => time + offsetAt(format, time) === wall)
    .sort((a, b) => a - b);
  if (!instants.length)
    throw new Error(
      `This local time does not exist in ${zone} because the clock moved forward.`
    );
  if (instants.length > 1 && occurrence === "ask") {
    throw new Error(
      `This local time occurs twice in ${zone}. Select the earlier or later occurrence, or include a UTC offset.`
    );
  }
  return new Date((occurrence === "later" ? instants.at(-1) : instants[0])!);
}
