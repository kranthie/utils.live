import { z } from "zod";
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
  input: z.string().describe("Decimal timestamp or calendar date to convert"),
});

const outputSchema = z.object({
  instant: instantFields.describe("Exact UTC and decimal timestamp values"),
  output: z.string().describe("Conversion result"),
  timestamp: z.number().describe("Whole Unix seconds (floor)"),
  timestampMs: z.number().describe("Whole Unix milliseconds (floor)"),
  iso: z.string().describe("ISO 8601 string"),
  utc: z.string().describe("UTC string"),
  local: z.string().describe("Local date string"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function execute(input: Input, options?: EpochOptions): Output {
  const instant = parseEpochInstant(input.input, options?.inputUnit);
  const { date, iso } = instant;
  const timestamp = Math.floor(date.getTime() / 1000);
  const timestampMs = date.getTime();
  const utc = date.toUTCString();
  const local = date.toString();

  const lines: string[] = [];
  lines.push(instant.interpretation);
  lines.push(`Unix Timestamp (s):  ${instant.seconds}`);
  lines.push(`Unix Timestamp (ms): ${instant.milliseconds}`);
  lines.push(`ISO 8601:            ${iso}`);
  lines.push(`UTC:                 ${utc}`);
  lines.push(`Local:               ${local}`);

  return {
    instant: displayInstant(instant),
    output: lines.join("\n"),
    timestamp,
    timestampMs,
    iso,
    utc,
    local,
  };
}

export const unixTimestamp = defineTool({
  meta: {
    id: "datetime/unix-timestamp",
    name: "Unix Timestamp Converter",
    description:
      "Convert timestamps in seconds, milliseconds, microseconds or nanoseconds to an exact UTC instant, or convert a date back to Unix time in your browser.",
    category: "datetime",
    subgroup: "Date Conversion",
    tier: ToolTier.CLIENT,
    keywords: ["unix", "timestamp", "epoch", "date", "convert", "time"],
    examples: [
      {
        title: "Unix Timestamp to Date",
        description: "Convert a Unix timestamp to a human-readable date",
        input: "1735689600",
        outputKind: "variable",
        output:
          "Input unit: seconds (estimated from digit count; choose the known unit to override).\nUnix Timestamp (s):  1735689600\nUnix Timestamp (ms): 1735689600000\nISO 8601:            2025-01-01T00:00:00.000Z\nUTC:                 Wed, 01 Jan 2025 00:00:00 GMT\nLocal:               Wed Jan 01 2025 00:00:00 GMT+0000 (Coordinated Universal Time)",
      },
      {
        title: "Date to Unix Timestamp",
        description: "Convert an ISO date string to a Unix timestamp",
        input: "2025-07-04T12:00:00Z",
        outputKind: "variable",
        output:
          "Input: calendar date.\nUnix Timestamp (s):  1751630400\nUnix Timestamp (ms): 1751630400000\nISO 8601:            2025-07-04T12:00:00.000Z\nUTC:                 Fri, 04 Jul 2025 12:00:00 GMT\nLocal:               Fri Jul 04 2025 12:00:00 GMT+0000 (Coordinated Universal Time)",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema: epochOptions,
  execute,
});
