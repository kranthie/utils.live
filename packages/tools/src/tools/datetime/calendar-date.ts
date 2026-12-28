export function validateCivilDate(
  year: number,
  month: number,
  day: number
): void {
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const lastDay =
    month === 2 ? (leap ? 29 : 28) : [4, 6, 9, 11].includes(month) ? 30 : 31;
  if (month < 1 || month > 12 || day < 1 || day > lastDay) {
    throw new Error("Invalid calendar date. Check the year, month, and day.");
  }
}

export function validateDatePart(value: string): void {
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?!\d)/.exec(value);
  if (iso) {
    try {
      validateCivilDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
    } catch {
      throw new Error(
        "Enter a valid date and time, for example 2026-01-15T09:00."
      );
    }
  }
}
