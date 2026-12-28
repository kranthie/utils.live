// Excel's 1900 system reserves day 60 for the nonexistent February 29.
// Use UTC on either side of that discontinuity, including fractional days.
const first = Date.UTC(1899, 11, 31);
const second = Date.UTC(1899, 11, 30);
const dayMs = 86_400_000;

export function excelSerialAt(ms: number): number {
  const origin = ms < Date.UTC(1900, 2, 1) ? first : second;
  return (ms - origin) / dayMs;
}

export function fromExcelSerial(serial: number): Date {
  if (Math.floor(serial) === 60)
    throw new Error(
      "Excel serial 60 represents February 29, 1900, which is not a valid calendar date."
    );
  return new Date((serial < 60 ? first : second) + Math.round(serial * dayMs));
}
