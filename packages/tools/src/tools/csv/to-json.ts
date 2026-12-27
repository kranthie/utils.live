import { z } from "zod";
import Papa from "papaparse";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import { CSV_PARSE_ERROR } from "../../core/error-codes";
import { sameDecimal } from "../json/decimal";

const inputSchema = z.object({
  input: z.string().describe("CSV string to convert to JSON"),
});

const outputSchema = z.object({
  output: z.string().describe("JSON array string"),
  rowCount: z.number().describe("Number of rows"),
  columnCount: z.number().describe("Number of columns"),
});

const optionsSchema = z.object({
  header: z.boolean().default(true).describe("First row contains headers"),
  delimiter: z.string().max(1).optional().describe("Column delimiter"),
  indent: z
    .number()
    .int()
    .min(0)
    .max(8)
    .default(2)
    .describe("JSON indentation"),
  dynamicTyping: z
    .boolean()
    .default(true)
    .describe(
      "Convert safe numbers and booleans. Dates and codes with leading zeros stay as text."
    ),
  trimValues: z
    .boolean()
    .default(true)
    .describe("Trim spaces around headers and cell values"),
  skipEmptyLines: z.boolean().default(true).describe("Skip empty lines"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

// Papa's built-in dynamic typing strips leading zeros and rewrites timestamps.
// Only infer numbers when JSON serialization retains their decimal value.
function inferCell(value: string): string | number | boolean | null {
  if (value === "true" || value === "TRUE") return true;
  if (value === "false" || value === "FALSE") return false;
  if (value === "") return null;
  if (!/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(value)) {
    return value;
  }

  const number = Number(value);
  if (
    !Number.isFinite(number) ||
    Object.is(number, -0) ||
    (Number.isInteger(number) && !Number.isSafeInteger(number))
  ) {
    return value;
  }
  return sameDecimal(value, String(number)) ? number : value;
}

/**
 * Converts CSV to JSON array.
 */
function execute(input: Input, options?: Options): Output {
  const header = options?.header ?? true;
  const delimiter = options?.delimiter;
  const indent = options?.indent ?? 2;
  const dynamicTyping = options?.dynamicTyping ?? true;
  const trimValues = options?.trimValues ?? true;
  const skipEmptyLines = options?.skipEmptyLines ?? true;

  try {
    const parseConfig: Papa.ParseConfig = {
      header,
      skipEmptyLines,
      transformHeader: (name) => (trimValues ? name.trim() : name),
      transform: (raw) => {
        const value = trimValues ? raw.trim() : raw;
        return dynamicTyping ? inferCell(value) : value;
      },
    };

    if (delimiter) {
      parseConfig.delimiter = delimiter;
    }

    const { data, errors, meta } = Papa.parse<
      Record<string, unknown> | unknown[]
    >(input.input, parseConfig);
    const columnCount =
      meta.fields?.length ?? (Array.isArray(data[0]) ? data[0].length : 0);
    // A single column of values has no delimiter for Papa to detect.
    const error = errors.find(
      (issue) =>
        issue.type !== "FieldMismatch" &&
        !(issue.code === "UndetectableDelimiter" && columnCount === 1)
    );
    if (error) throw new Error(error.message);

    const output = JSON.stringify(data, null, indent);

    return {
      output,
      rowCount: data.length,
      columnCount,
    };
  } catch (err) {
    throw createToolError({
      code: CSV_PARSE_ERROR,
      message: `Invalid CSV: ${err instanceof Error ? err.message : "Parse error"}`,
    });
  }
}

/**
 * CSV to JSON tool.
 * Converts CSV to JSON array format.
 */
export const csvToJson = defineTool({
  meta: {
    id: "csv/to-json",
    name: "CSV to JSON",
    description:
      "Free online CSV to JSON converter — transform CSV data into a JSON array of objects instantly in your browser. No data is stored. Auto-detects numbers and booleans, supports custom delimiters and configurable indentation.",
    category: "csv",
    tier: ToolTier.CLIENT,
    keywords: [
      "csv",
      "json",
      "convert",
      "transform",
      "array",
      "object",
      "api",
      "parser",
    ],
    ui: { outputRenderer: "code", outputLanguage: "json" },
    examples: [
      {
        title: "Employee table to JSON array",
        description:
          "Convert a 3-row CSV with headers to a JSON array of objects with auto-typed numbers",
        input:
          "name,age,department\nAlice,30,Engineering\nBob,25,Marketing\nCarol,35,Design",
        output:
          '{"output":"[\\n  {\\n    \\"name\\": \\"Alice\\",\\n    \\"age\\": 30,\\n    \\"department\\": \\"Engineering\\"\\n  },\\n  {\\n    \\"name\\": \\"Bob\\",\\n    \\"age\\": 25,\\n    \\"department\\": \\"Marketing\\"\\n  },\\n  {\\n    \\"name\\": \\"Carol\\",\\n    \\"age\\": 35,\\n    \\"department\\": \\"Design\\"\\n  }\\n]","rowCount":3,"columnCount":3}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
