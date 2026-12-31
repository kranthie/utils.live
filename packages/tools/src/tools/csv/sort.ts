import { z } from "zod";
import Decimal from "decimal.js";
import { csvDelimiter, readCsvRows, writeCsvRows } from "./records";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import { CSV_PARSE_ERROR } from "../../core/error-codes";

const inputSchema = z.object({
  input: z.string().describe("CSV string to sort"),
});

const outputSchema = z.object({
  output: z.string().describe("Sorted CSV string"),
  rowCount: z.number().describe("Number of rows"),
});

const optionsSchema = z.object({
  column: z
    .string()
    .default("name")
    .describe("Column heading or zero-based index without headers"),
  order: z.enum(["asc", "desc"]).default("asc").describe("Sort order"),
  numeric: z.boolean().default(false).describe("Sort as numbers"),
  header: z.boolean().default(true).describe("First row is header"),
  delimiter: z.string().max(1).default(",").describe("Column delimiter"),
  caseInsensitive: z.boolean().default(false).describe("Case-insensitive sort"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

/**
 * Sorts CSV rows by column.
 */
function execute(input: Input, options?: Options): Output {
  const column = options?.column;
  const order = options?.order ?? "asc";
  const numeric = options?.numeric ?? false;
  const header = options?.header ?? true;
  const delimiter = csvDelimiter(input.input, options?.delimiter ?? ",");
  const caseInsensitive = options?.caseInsensitive ?? false;

  if (!column) {
    throw createToolError({
      code: CSV_PARSE_ERROR,
      message: "Column is required for sorting",
    });
  }

  const rows = readCsvRows(input.input, delimiter);
  const headers = header ? rows.shift() : undefined;
  const index = headers
    ? headers.indexOf(column)
    : /^(0|[1-9]\d*)$/.test(column)
      ? Number(column)
      : -1;
  if (
    (headers || rows.length) &&
    (index < 0 ||
      (headers
        ? headers.lastIndexOf(column) !== index
        : !rows.some((row) => index < row.length)))
  ) {
    throw createToolError({
      code: CSV_PARSE_ERROR,
      message: headers
        ? `Choose a unique column heading. Could not resolve ${JSON.stringify(column)}.`
        : "Choose a zero-based column index present in the CSV.",
    });
  }

  // Only the sort key is interpreted. Keep original values, including dates,
  // leading zeros and the spelling of decimals, in the exported rows.
  const keyed = rows.map((row) => {
    const value = row[index] ?? "";
    const trimmed = value.trim();
    const number =
      numeric && /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?$/.test(trimmed)
        ? new Decimal(trimmed)
        : undefined;
    return {
      row,
      value: caseInsensitive ? value.toLowerCase() : value,
      number,
    };
  });
  keyed.sort((a, b) => {
    // Blanks and non-numeric values stay last in both numeric sort directions.
    if (numeric && (!a.number || !b.number))
      return Number(!!b.number) - Number(!!a.number);
    const comparison = numeric
      ? a.number!.cmp(b.number!)
      : a.value.localeCompare(b.value);
    return order === "desc" ? -comparison : comparison;
  });
  const sorted = keyed.map(({ row }) => row);
  return {
    output: writeCsvRows(headers ? [headers, ...sorted] : sorted, {
      delimiter,
    }),
    rowCount: sorted.length,
  };
}

/**
 * CSV Sort tool.
 * Sorts CSV rows by column.
 */
export const csvSort = defineTool({
  meta: {
    id: "csv/sort",
    name: "CSV Sort",
    description:
      "Free online CSV sorter — sort rows by any column instantly in your browser. No data is stored. Supports ascending/descending order, numeric sorting, case-insensitive comparison, and custom delimiters.",
    category: "csv",
    tier: ToolTier.CLIENT,
    keywords: [
      "csv",
      "sort",
      "order",
      "arrange",
      "ascending",
      "descending",
      "rank",
    ],
    ui: { outputRenderer: "code" },
    examples: [
      {
        title: "Sort employees by age (numeric ascending)",
        description: "Sort a 3-row CSV numerically by the age column",
        input:
          "name,age,department\nCarol,35,Design\nAlice,30,Engineering\nBob,25,Marketing",
        options: { column: "age", numeric: true },
        output:
          '{"output":"name,age,department\\r\\nBob,25,Marketing\\r\\nAlice,30,Engineering\\r\\nCarol,35,Design","rowCount":3}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
