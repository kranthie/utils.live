import { z } from "zod";
import Papa from "papaparse";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import { CSV_COLUMN_MISMATCH, CSV_PARSE_ERROR } from "../../core/error-codes";
import { ToolExecutionError } from "../../types/error";
import { sameDecimal } from "../json/decimal";

const columnType = z.enum(["auto", "text", "number", "boolean"]);
export type CsvColumnType = z.infer<typeof columnType>;

const inputSchema = z.object({
  input: z.string().describe("CSV string to convert to JSON"),
  // Overrides belong to this document. Keep them out of saved tool options.
  columnTypes: z
    .record(z.string().regex(/^(0|[1-9]\d*)$/), columnType)
    .optional(),
  previewStart: z.number().int().nonnegative().optional(),
});

const previewSchema = z.object({
  start: z.number(),
  total: z.number(),
  pageSize: z.number(),
  columns: z.array(
    z.object({
      name: z.string(),
      samples: z.array(z.string()),
      inferred: z.enum(["text", "number", "boolean", "mixed", "empty"]),
    })
  ),
});
export type CsvPreview = z.infer<typeof previewSchema>;
const PAGE_SIZE = 12;

const outputSchema = z.object({
  output: z.string().describe("JSON array string"),
  rowCount: z.number().describe("Number of rows"),
  columnCount: z.number().describe("Number of columns"),
  preview: previewSchema.optional(),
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

type Cell = ReturnType<typeof inferCell>;

function sampleColumn(
  column: CsvPreview["columns"][number],
  value: string,
  inferred: Cell
): void {
  if (!value) return;
  const type =
    typeof inferred === "number"
      ? "number"
      : typeof inferred === "boolean"
        ? "boolean"
        : "text";
  if (column.inferred === "empty") column.inferred = type;
  else if (column.inferred !== type) column.inferred = "mixed";
  if (column.samples.length < 2) {
    const sample = value.length > 80 ? value.slice(0, 80) + "…" : value;
    if (!column.samples.includes(sample)) column.samples.push(sample);
  }
}

function convertCell(
  value: string,
  inferred: Cell,
  type: CsvColumnType,
  row: number,
  column: string
): Cell {
  if (type === "text") return value;
  if (type === "auto" || inferred === null) return inferred;
  // Only an explicit numeric override may remove padding or a leading plus.
  let converted: Cell = inferred;
  if (typeof inferred === "string") {
    converted =
      type === "number"
        ? inferCell(
            value.replace(/^\+(?=\d)/, "").replace(/^(-?)0+(?=\d)/, "$1")
          )
        : inferCell(value.toLowerCase());
  }
  if (typeof converted === type) return converted;
  const expected =
    type === "boolean"
      ? "true or false"
      : "a number that can be represented without rounding";
  throw createToolError({
    code: CSV_COLUMN_MISMATCH,
    message: `Data row ${row}, column “${column}” requires ${expected}. Choose Text to preserve the original values.`,
  });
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
    // Parse as rows to preserve positional column identities, including integer
    // header names and special object keys such as "__proto__".
    const { data: rows, errors } = Papa.parse<string[]>(input.input, {
      ...(delimiter && { delimiter }),
      skipEmptyLines,
      ...(trimValues && { transform: (value: string) => value.trim() }),
    });
    const headers = header ? rows.shift() : undefined;
    const columnCount =
      headers?.length ??
      rows.reduce((width, row) => Math.max(width, row.length), 0);
    const error = errors.find(
      (issue) => !(issue.code === "UndetectableDelimiter" && columnCount === 1)
    );
    if (error) throw new Error(error.message);
    if (headers && new Set(headers).size !== headers.length) {
      throw new Error(
        "Duplicate headers. Give each column a unique name or turn off Header."
      );
    }
    if (
      Object.keys(input.columnTypes ?? {}).some(
        (index) => Number(index) >= columnCount
      )
    ) {
      throw new Error("A type override refers to a column outside this CSV.");
    }

    const name = (index: number): string => {
      const title = headers?.[index];
      if (!title) return `Column ${index + 1}`;
      return title.length > 80
        ? `${title.slice(0, 80)}… (column ${index + 1})`
        : title;
    };
    const start = input.previewStart;
    const preview: CsvPreview | undefined =
      start === undefined
        ? undefined
        : {
            start,
            total: columnCount,
            pageSize: PAGE_SIZE,
            columns: Array.from(
              { length: Math.min(PAGE_SIZE, columnCount - start) },
              (_, i) => ({
                name: name(start + i),
                samples: [],
                inferred: "empty",
              })
            ),
          };
    const data = rows.map((row, rowIndex) => {
      if (headers && row.length !== headers.length) {
        throw new Error(
          `Data row ${rowIndex + 1} has ${row.length} fields. Expected ${headers.length} based on the header.`
        );
      }
      const cells = row.map((value, index) => {
        const inferred = inferCell(value);
        const column = preview?.columns[index - preview.start];
        if (column) sampleColumn(column, value, inferred);
        const type =
          input.columnTypes?.[index] ?? (dynamicTyping ? "auto" : "text");
        return convertCell(value, inferred, type, rowIndex + 1, name(index));
      });
      return headers
        ? Object.fromEntries(headers.map((key, i) => [key, cells[i]]))
        : cells;
    });

    return {
      output: JSON.stringify(data, null, indent),
      rowCount: data.length,
      columnCount,
      ...(preview && { preview }),
    };
  } catch (err) {
    if (err instanceof ToolExecutionError) throw err;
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
      "Convert CSV to JSON in your browser. Preview each column, keep ZIP codes and long IDs as text, and choose which values become numbers or booleans.",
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
        title: "ZIP codes and quantities",
        description:
          "Compare the detected values, then choose Text for the entire ZIP column to keep both ZIP codes as strings.",
        input: "zip,quantity,active\n02108,5,true\n90210,12,false",
        output:
          '{"output":"[\\n  {\\n    \\"zip\\": \\"02108\\",\\n    \\"quantity\\": 5,\\n    \\"active\\": true\\n  },\\n  {\\n    \\"zip\\": 90210,\\n    \\"quantity\\": 12,\\n    \\"active\\": false\\n  }\\n]","rowCount":2,"columnCount":3}',
      },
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
