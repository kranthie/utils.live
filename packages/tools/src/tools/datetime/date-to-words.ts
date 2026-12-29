import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { validateCivilDate } from "./calendar-date";
import {
  epochOptions,
  parseEpochInstant,
  type EpochOptions,
} from "./epoch-instant";

const inputSchema = z.object({
  input: z
    .string()
    .describe(
      "Full date (YYYY-MM-DD, M/D/YYYY or an English month name), date and time, or decimal Unix timestamp. Times without a zone use UTC."
    ),
});

const optionsSchema = z.object({
  inputUnit: epochOptions.shape.inputUnit.describe(
    "For numeric timestamps, choose a unit or estimate it from the digit count. Calendar dates ignore this setting."
  ),
});

const outputSchema = z.object({
  utcDate: z.string().describe("Interpreted calendar day in UTC"),
  interpretation: z
    .string()
    .optional()
    .describe("Timestamp unit or interpretation of numeric month-first dates"),
  formal: z.string().describe("Full date with weekday"),
  monthFirst: z.string().describe("Month first in US English"),
  dayFirst: z.string().describe("Day first in UK English"),
  output: z.string().describe("Date spelled out in words"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

const ONES = [
  "",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
];
const TENS = [
  "",
  "",
  "twenty",
  "thirty",
  "forty",
  "fifty",
  "sixty",
  "seventy",
  "eighty",
  "ninety",
];

function numberToWords(n: number): string {
  if (n === 0) return "zero";
  if (n < 20) return ONES[n]!;
  if (n < 100) {
    const ten = TENS[Math.floor(n / 10)]!;
    const one = ONES[n % 10];
    return one ? `${ten}-${one}` : ten;
  }
  if (n < 1000) {
    const hundred = `${ONES[Math.floor(n / 100)]} hundred`;
    const rem = n % 100;
    return rem ? `${hundred} and ${numberToWords(rem)}` : hundred;
  }
  if (n < 1000000) {
    const thousand = `${numberToWords(Math.floor(n / 1000))} thousand`;
    const rem = n % 1000;
    return rem ? `${thousand} ${numberToWords(rem)}` : thousand;
  }
  return String(n);
}

function ordinal(n: number): string {
  const w = numberToWords(n);
  if (w.endsWith("one")) return w.slice(0, -3) + "first";
  if (w.endsWith("two")) return w.slice(0, -3) + "second";
  if (w.endsWith("three")) return w.slice(0, -5) + "third";
  if (w.endsWith("five")) return w.slice(0, -4) + "fifth";
  if (w.endsWith("eight")) return w + "h";
  if (w.endsWith("nine")) return w.slice(0, -4) + "ninth";
  if (w.endsWith("twelve")) return w.slice(0, -6) + "twelfth";
  if (w.endsWith("y")) return w.slice(0, -1) + "ieth";
  return w + "th";
}

function writtenYear(year: number, style: "formal" | "us" | "uk"): string {
  const value = year > 0 ? year : 1 - year;
  let words = numberToWords(value);
  if (style === "us") words = words.replaceAll(" hundred and ", " hundred ");
  if (style === "uk" && value >= 1000 && value % 1000 > 0 && value % 1000 < 100)
    words = words.replace(" thousand ", " thousand and ");
  return year > 0 ? words : words + " BC";
}

// Normalize supported calendar forms before parsing. Passing raw free-form text
// to Date.parse can shift a day with the browser zone or roll Feb 29 into March.
function calendarInput(value: string): string {
  const invalid = (): Error =>
    new Error(
      "Invalid calendar date. Use a full date such as 2025-07-04, 7/4/2025 or 4 July 2025."
    );
  if (value.length > 160) throw invalid();
  const raw = value.replace(
    /^(?:mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)\.?,?\s+/i,
    ""
  );
  const iso = /^([+-]\d{6}|\d{4})([-/])(\d{1,2})\2(\d{1,2})(.*)$/.exec(raw);
  const us = /^(\d{1,2})([/-])(\d{1,2})\2(\d{4})(.*)$/.exec(raw);
  const named = /^([a-zA-Z]+)\.?\s+(\d{1,2}),?\s+(\d{4})(.*)$/.exec(raw);
  const reverse = /^(\d{1,2})\s+([a-zA-Z]+)\.?,?\s+(\d{4})(.*)$/.exec(raw);
  let year: string, month: number, day: number, tail: string;
  if (iso) {
    year = iso[1]!;
    month = Number(iso[3]);
    day = Number(iso[4]);
    tail = iso[5]!;
  } else if (us) {
    year = us[4]!;
    month = Number(us[1]);
    day = Number(us[3]);
    tail = us[5]!;
  } else if (named || reverse) {
    const token = (named?.[1] ?? reverse![2]!)
      .toLowerCase()
      .replace(/^sept$/, "sep");
    month =
      MONTHS.findIndex((item) =>
        [item.toLowerCase(), item.slice(0, 3).toLowerCase()].includes(token)
      ) + 1;
    day = Number(named?.[2] ?? reverse?.[1]);
    year = (named ?? reverse)![3]!;
    tail = (named ?? reverse)![4]!;
  } else throw invalid();

  if (year === "-000000") throw invalid();
  validateCivilDate(Number(year), month, day);
  const base =
    year +
    "-" +
    String(month).padStart(2, "0") +
    "-" +
    String(day).padStart(2, "0");
  if (!tail) return base;
  // Use UTC if the input has no explicit offset. Normalize common RFC dates
  // and 12-hour English times to the same ISO representation.
  const time =
    /^(?:[Tt]|,?\s+)(\d{1,2})(:\d{2}(?::\d{2}(?:\.\d+)?)?)(?:\s*(am|pm))?(?:\s*(z|utc|gmt|[+-]\d{2}:?\d{2}))?$/i.exec(
      tail
    );
  if (!time) throw invalid();
  let hour = Number(time[1]);
  if (time[3]) {
    if (hour < 1 || hour > 12) throw invalid();
    hour = (hour % 12) + (time[3].toLowerCase() === "pm" ? 12 : 0);
  }
  const zone = time[4]?.replace(/^([+-]\d\d)(\d\d)$/, "$1:$2");
  const offset = zone && /^[+-]/.test(zone) ? zone : "Z";
  return base + "T" + String(hour).padStart(2, "0") + time[2] + offset;
}

function execute(input: Input, options?: EpochOptions): Output {
  const source = input.input.trim();
  const numeric = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(source);
  const { date, iso, interpretation } = parseEpochInstant(
    numeric ? source : calendarInput(source),
    numeric ? options?.inputUnit : "auto"
  );
  const weekday = DAYS[date.getUTCDay()]!;
  const month = MONTHS[date.getUTCMonth()]!;
  const day = ordinal(date.getUTCDate());
  const year = date.getUTCFullYear();
  const formal =
    weekday +
    ", the " +
    day +
    " of " +
    month +
    ", " +
    writtenYear(year, "formal");
  const monthFirst = month + " " + day + ", " + writtenYear(year, "us");
  const dayFirst =
    "the " + day + " of " + month + ", " + writtenYear(year, "uk");
  return {
    output: [formal, monthFirst, dayFirst].join("\n"),
    utcDate: iso.slice(0, iso.indexOf("T")),
    interpretation: numeric
      ? interpretation
      : /^\d{1,2}[/-]\d{1,2}[/-]/.test(source)
        ? "Read as month/day/year. Use YYYY-MM-DD to make the order explicit."
        : undefined,
    formal,
    monthFirst,
    dayFirst,
  };
}

export const dateToWords = defineTool({
  meta: {
    id: "datetime/date-to-words",
    name: "Date to Words",
    description:
      "Convert a date or Unix timestamp to English words. Check the UTC day and copy a formal, US or UK version.",
    category: "datetime",
    subgroup: "Date Conversion",
    tier: ToolTier.CLIENT,
    keywords: ["date", "words", "spell", "written", "english", "ordinal"],
    examples: [
      {
        title: "Spell Out a Date",
        description: "Convert an ISO date to written English",
        input: "2025-07-04",
        output:
          "Friday, the fourth of July, two thousand twenty-five\nJuly fourth, two thousand twenty-five\nthe fourth of July, two thousand and twenty-five",
      },
      {
        title: "Unix seconds",
        description: "Read an exact timestamp at the start of 2100",
        input: "4102444800",
        options: { inputUnit: "seconds" },
        output:
          "Friday, the first of January, two thousand one hundred\nJanuary first, two thousand one hundred\nthe first of January, two thousand one hundred",
      },
    ],
  },
  inputSchema,
  optionsSchema,
  outputSchema,
  execute,
});
