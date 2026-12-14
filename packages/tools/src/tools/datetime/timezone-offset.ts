// Look up the actual IANA offset, including fractional hours and historical seconds.
export function offsetAt(format: Intl.DateTimeFormat, time: number): number {
  const label = format
    .formatToParts(time)
    .find((part) => part.type === "timeZoneName")?.value;
  if (label === "GMT") return 0;
  const match = /^GMT([+-])(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(label ?? "");
  if (!match)
    throw new Error("The browser could not resolve the zone's UTC offset.");
  const seconds =
    Number(match[2]) * 3600 + Number(match[3]) * 60 + Number(match[4] ?? 0);
  return (match[1] === "-" ? -1 : 1) * seconds * 1000;
}
