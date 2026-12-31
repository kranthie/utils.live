export function parseField(
  field: string,
  min: number,
  max: number,
  expand = true
): Set<number> {
  const values = new Set<number>();

  for (const part of field.split(",")) {
    const match = /^(\*|\d+)(?:-(\d+))?(?:\/(\d+))?$/.exec(part);
    if (!match || (match[1] === "*" && match[2])) {
      throw new Error(
        `Invalid cron field '${field}'. Use numbers, *, lists, ranges or positive steps.`
      );
    }
    const start = match[1] === "*" ? min : Number(match[1]);
    const end = match[2]
      ? Number(match[2])
      : match[1] === "*" || match[3]
        ? max
        : start;
    const step = Number(match[3] ?? 1);
    if (
      start < min ||
      end > max ||
      end < start ||
      !Number.isSafeInteger(step) ||
      step < 1
    ) {
      throw new Error(
        `Invalid cron field '${field}'. Use values from ${min} to ${max}, ascending ranges and positive steps.`
      );
    }
    if (expand) for (let i = start; i <= end; i += step) values.add(i);
  }

  return values;
}

const fields = [
  ["Minute", 0, 59],
  ["Hour", 0, 23],
  ["Day-of-month", 1, 31],
  ["Month", 1, 12],
  ["Day-of-week", 0, 7],
  ["Year", 1000, 9999],
] as const;

export function cronErrors(
  parts: string[],
  allowYear: boolean,
  allowQuestion = true
): string[] {
  if (parts.length !== 5 && !(allowYear && parts.length === 6)) {
    return [
      allowYear
        ? "Expected five fields and an optional trailing year."
        : "Expected five fields in minute, hour, day, month and weekday order.",
    ];
  }
  const errors: string[] = [];
  parts.forEach((value, index) => {
    if (allowQuestion && value === "?" && (index === 2 || index === 4)) return;
    const [name, min, max] = fields[index]!;
    try {
      parseField(value, min, max, false);
    } catch (err) {
      const detail = /^\d+$/.test(value)
        ? "value '" + value + "' out of range (must be " + min + "-" + max + ")"
        : err instanceof Error
          ? err.message
          : "Invalid field";
      errors.push(name + ": " + detail);
    }
  });
  return errors;
}

export function describeField(
  value: string,
  unit: string,
  names?: string[]
): string {
  if (value === "*") return "every " + unit;
  const label = (n: string): string => names?.[Number(n)] ?? n;
  return value
    .split(",")
    .map((item) => {
      const [range, step] = item.split("/");
      const [start, end] = range!.split("-");
      if (step) {
        const every =
          "every " + step + " " + unit + (Number(step) === 1 ? "" : "s");
        if (start === "*") return every;
        return (
          every +
          " starting at " +
          label(start!) +
          (end ? " through " + label(end) : "")
        );
      }
      if (end) return unit + " " + label(start!) + " through " + label(end);
      if (start === "*") return "every " + unit;
      return "at " + unit + " " + label(start!);
    })
    .join(" or ");
}

export function describeDays(
  dom: string,
  dow: string,
  names: string[]
): string {
  const day =
    dom === "*" || dom === "?" ? "" : describeField(dom, "day-of-month");
  const weekday =
    dow === "*" || dow === "?" ? "" : describeField(dow, "day-of-week", names);
  if (!day || !weekday) return day || weekday;
  const either = !dom.startsWith("*") && !dow.startsWith("*");
  return day + (either ? " or " : " and ") + weekday;
}
