import { z } from "zod";
import { excelSerialAt } from "./excel-serial";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import {
  displayInstant,
  instantFields,
  epochOptions,
  parseEpochInstant,
  type EpochOptions,
} from "./epoch-instant";

const inputSchema = z.object({
  input: z.string().describe("Timestamp or date string to convert"),
});

const outputSchema = z.object({
  instant: instantFields.describe("Exact UTC and decimal timestamp values"),
  output: z.string().describe("Multiple epoch format conversions"),
  seconds: z.number().describe("Whole Unix seconds (floor)"),
  milliseconds: z.number().describe("Whole Unix milliseconds (floor)"),
  microseconds: z.string().describe("Unix epoch (microseconds)"),
  nanoseconds: z.string().describe("Unix epoch (nanoseconds)"),
  excelSerial: z.number().describe("Excel serial date"),
  julianDay: z.number().describe("Julian Day Number"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function execute(input: Input, options?: EpochOptions): Output {
  const instant = parseEpochInstant(input.input, options?.inputUnit);
  const ms = instant.date.getTime();
  const seconds = Math.floor(ms / 1000);

  const excelSerial = excelSerialAt(ms);

  // Julian Day at the Unix epoch (midnight UTC on 1970-01-01).
  const julianDay = ms / 86400000 + 2440587.5;

  const lines: string[] = [];
  lines.push(`Epoch Conversions for: ${instant.iso}`);
  lines.push(instant.interpretation);
  lines.push("");
  lines.push(`Seconds:      ${instant.seconds}`);
  lines.push(`Milliseconds: ${instant.milliseconds}`);
  lines.push(`Microseconds: ${instant.microseconds}`);
  lines.push(`Nanoseconds:  ${instant.nanoseconds}`);
  lines.push(`Excel Serial: ${excelSerial.toFixed(6)}`);
  lines.push(`Julian Day:   ${julianDay.toFixed(6)}`);

  return {
    instant: displayInstant(instant),
    output: lines.join("\n"),
    seconds,
    milliseconds: ms,
    microseconds: instant.microseconds,
    nanoseconds: instant.nanoseconds,
    excelSerial: Math.round(excelSerial * 1000000) / 1000000,
    julianDay: Math.round(julianDay * 1000000) / 1000000,
  };
}

export const epochConverter = defineTool({
  meta: {
    id: "datetime/epoch-converter",
    name: "Epoch Converter",
    description:
      "Free online epoch converter — convert between Unix seconds, milliseconds, microseconds, and nanoseconds instantly in your browser. No data is stored. Also shows Excel serial and Julian Day.",
    category: "datetime",
    subgroup: "Date Conversion",
    tier: ToolTier.CLIENT,
    keywords: ["epoch", "timestamp", "convert", "unix", "time"],
    examples: [
      {
        title: "Convert ISO Date to Epoch",
        description: "Convert an ISO date to various epoch formats",
        input: "2025-01-01T00:00:00Z",
        output:
          "Epoch Conversions for: 2025-01-01T00:00:00.000Z\nInput: calendar date.\n\nSeconds:      1735689600\nMilliseconds: 1735689600000\nMicroseconds: 1735689600000000\nNanoseconds:  1735689600000000000\nExcel Serial: 45658.000000\nJulian Day:   2460676.500000",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema: epochOptions,
  execute,
});
