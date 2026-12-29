import { validateCivilDate } from "../datetime/calendar-date";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Text to extract dates from"),
});

const outputSchema = z.object({
  dates: z
    .array(
      z.object({
        original: z.string().describe("Original date string"),
        parsed: z
          .union([z.string(), z.undefined()])
          .describe("Parsed ISO date"),
        candidates: z
          .array(z.string())
          .optional()
          .describe(
            "Possible dates for ambiguous values, month first then day first"
          ),
        format: z.string().describe("Detected format"),
      })
    )
    .describe("Extracted dates"),
  count: z.number().describe("Number of dates found"),
  unique: z.array(z.string()).describe("Unique date strings"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

const optionsSchema = z.object({
  dateOrder: z
    .enum(["month-first", "day-first", "flag"])
    .default("month-first")
    .describe(
      "Ambiguous slash or dash dates only. Flag shows both possibilities. Dotted dates use day first."
    ),
});
type Order = z.infer<typeof optionsSchema>["dateOrder"];
type Found = Output["dates"][number];
type Parsed = Pick<Found, "format" | "parsed" | "candidates">;

// A calendar date has no UTC offset. Validate before formatting so dates like
// February 30 stay unresolved and years below 100 retain all four digits.
function civil(year: number, month: number, day: number): string | undefined {
  try {
    validateCivilDate(year, month, day);
  } catch {
    return undefined;
  }
  return [
    String(year).padStart(4, "0"),
    String(month).padStart(2, "0"),
    String(day).padStart(2, "0"),
  ].join("-");
}

function numericDate(match: RegExpMatchArray, order: Order): Parsed {
  const a = Number(match[1]),
    b = Number(match[3]),
    year = Number(match[4]);
  const us = civil(year, a, b),
    eu = civil(year, b, a);
  if (match[2] === ".") return { format: "DD/MM/YYYY", parsed: eu };
  const candidates = us && eu && us !== eu ? [us, eu] : undefined;
  if (candidates && order === "flag")
    return {
      format: "MM/DD/YYYY or DD/MM/YYYY",
      parsed: undefined,
      candidates,
    };
  const dayFirst = us && !eu ? false : eu && !us ? true : order === "day-first";
  return {
    format: dayFirst ? "DD/MM/YYYY" : "MM/DD/YYYY",
    parsed: dayFirst ? eu : us,
    ...(candidates ? { candidates } : {}),
  };
}

const months = "jan feb mar apr may jun jul aug sep oct nov dec".split(" ");
function writtenDate(match: RegExpMatchArray, dayFirst: boolean): Parsed {
  const month =
    months.indexOf(match[dayFirst ? 2 : 1]!.slice(0, 3).toLowerCase()) + 1;
  return {
    format: dayFirst ? "DD Month YYYY" : "Month DD, YYYY",
    parsed: civil(Number(match[3]), month, Number(match[dayFirst ? 1 : 2])),
  };
}

function localDay(word: string, now: Date): string {
  const shift = word === "yesterday" ? -1 : word === "tomorrow" ? 1 : 0;
  // Read the local date once. Move by whole calendar days, even across DST.
  return new Date(
    Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + shift)
  )
    .toISOString()
    .slice(0, 10);
}

type DatePattern = {
  match: RegExp;
  parse: (match: RegExpMatchArray, order: Order, now: Date) => Parsed;
};
const patterns: DatePattern[] = [
  {
    match: /\b(\d{4})-(\d{2})-(\d{2})(?=\b|T\d{2}:)/g,
    parse: (m) => ({
      format: "YYYY-MM-DD",
      parsed: civil(Number(m[1]), Number(m[2]), Number(m[3])),
    }),
  },
  { match: /\b(\d{1,2})([./-])(\d{1,2})\2(\d{4})\b/g, parse: numericDate },
  {
    match:
      /\b(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/gi,
    parse: (m) => writtenDate(m, false),
  },
  {
    match:
      /\b(\d{1,2})(?:st|nd|rd|th)?\s+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\.?,?\s+(\d{4})\b/gi,
    parse: (m) => writtenDate(m, true),
  },
  {
    match: /\b(today|yesterday|tomorrow)\b/gi,
    parse: (m, _order, now) => ({
      format: "relative",
      parsed: localDay(m[0].toLowerCase(), now),
    }),
  },
];

function execute(
  input: Input,
  options?: z.infer<typeof optionsSchema>
): Output {
  const now = new Date();
  const found: Array<{ index: number; value: Found }> = [];
  const seen = new Set<string>();
  for (const pattern of patterns) {
    for (const match of input.input.matchAll(pattern.match)) {
      const original = match[0];
      const key = original.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      const value = {
        original,
        ...pattern.parse(match, options?.dateOrder ?? "month-first", now),
      };
      found.push({ index: match.index, value });
    }
  }
  const dates = found.sort((a, b) => a.index - b.index).map((x) => x.value);
  return {
    dates,
    count: dates.length,
    unique: dates.map((x) => x.original.toLowerCase()),
  };
}

/**
 * Date Extractor tool.
 * Extracts dates from text.
 */
export const dateExtractor = defineTool({
  meta: {
    id: "text/date-extractor",
    name: "Date Extractor",
    description:
      "Free online date extractor — find and parse dates from any text instantly in your browser. No data is stored. Recognizes ISO, US, European, written, and relative date formats.",
    category: "text",
    subgroup: "Extraction",
    tier: ToolTier.CLIENT,
    keywords: ["date", "extract", "time", "calendar", "parse"],
    examples: [
      {
        title: "Extract dates from text",
        description: "Find dates in various formats within a paragraph",
        input:
          "The meeting is on 2024-01-15 and the deadline is March 20, 2024.",
        output:
          '{\n  "dates": [\n    {\n      "original": "2024-01-15",\n      "format": "YYYY-MM-DD",\n      "parsed": "2024-01-15"\n    },\n    {\n      "original": "March 20, 2024",\n      "format": "Month DD, YYYY",\n      "parsed": "2024-03-20"\n    }\n  ],\n  "count": 2,\n  "unique": [\n    "2024-01-15",\n    "march 20, 2024"\n  ]\n}',
      },
      {
        title: "Review an ambiguous date",
        description:
          "Keep both readings of a numeric date visible and check a leap day.",
        input: "Scheduled 03/04/2026. Check 29/02/2024 and 2025-02-29.",
        options: { dateOrder: "flag" },
        output:
          '{\n  "dates": [\n    {\n      "original": "03/04/2026",\n      "format": "MM/DD/YYYY or DD/MM/YYYY",\n      "candidates": [\n        "2026-03-04",\n        "2026-04-03"\n      ]\n    },\n    {\n      "original": "29/02/2024",\n      "format": "DD/MM/YYYY",\n      "parsed": "2024-02-29"\n    },\n    {\n      "original": "2025-02-29",\n      "format": "YYYY-MM-DD"\n    }\n  ],\n  "count": 3,\n  "unique": [\n    "03/04/2026",\n    "29/02/2024",\n    "2025-02-29"\n  ]\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
