function daysInCalendarMonth(year: number, month: number): number {
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  return month === 2
    ? leap
      ? 29
      : 28
    : [4, 6, 9, 11].includes(month)
      ? 30
      : 31;
}

// Date.UTC maps years 0–99 to 1900–1999. Keep a zero-based month like Date.UTC.
export function utcDate(year: number, month: number, day: number): Date {
  const date = new Date(0);
  date.setUTCFullYear(year, month, day);
  return date;
}

export function addUTCMonths(anchor: Date, months: number): Date {
  const result = new Date(anchor);
  // Set all fields together. The first of a month can fall outside the
  // supported Date range even when the requested day itself is representable.
  const target = anchor.getUTCMonth() + months;
  const year = anchor.getUTCFullYear() + Math.floor(target / 12);
  const month = ((target % 12) + 12) % 12;
  const lastDay = daysInCalendarMonth(year, month + 1);
  result.setUTCFullYear(year, month, Math.min(anchor.getUTCDate(), lastDay));
  if (!Number.isFinite(result.getTime()))
    throw new Error("Result is outside the supported date range.");
  return result;
}

export function utcDayOfYear(date: Date): number {
  // The first supported Date starts in April. Computing January 1 for that
  // year falls outside the runtime range and produces an invalid ordinal.
  let ordinal = date.getUTCDate();
  for (let month = 1; month <= date.getUTCMonth(); month++)
    ordinal += daysInCalendarMonth(date.getUTCFullYear(), month);
  return ordinal;
}

export function isoWeek(date: Date): { year: number; week: number } {
  const thursday = new Date(date);
  thursday.setUTCDate(thursday.getUTCDate() + 4 - (thursday.getUTCDay() || 7));
  return {
    year: thursday.getUTCFullYear(),
    week: Math.ceil(utcDayOfYear(thursday) / 7),
  };
}

export function isoYear(year: number): string {
  if (year >= 0 && year <= 9999) return String(year).padStart(4, "0");
  return (year < 0 ? "-" : "+") + String(Math.abs(year)).padStart(6, "0");
}

export function validateCivilDate(
  year: number,
  month: number,
  day: number
): void {
  const lastDay = daysInCalendarMonth(year, month);
  if (
    ![year, month, day].every(Number.isInteger) ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > lastDay
  ) {
    throw new Error("Invalid calendar date. Check the year, month, and day.");
  }
}

export function validateDatePart(value: string): void {
  const yearFirst = /^([+-]\d{6}|\d{4})[-/](\d{1,2})[-/](\d{1,2})(?!\d)/.exec(
    value
  );
  const monthFirst = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?!\d)/.exec(value);
  if (yearFirst)
    validateCivilDate(
      Number(yearFirst[1]),
      Number(yearFirst[2]),
      Number(yearFirst[3])
    );
  else if (monthFirst)
    validateCivilDate(
      Number(monthFirst[3]),
      Number(monthFirst[1]),
      Number(monthFirst[2])
    );
}
