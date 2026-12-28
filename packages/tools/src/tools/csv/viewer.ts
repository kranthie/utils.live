import { z } from "zod";
import { gridFromRows } from "./preview";
import { parse } from "papaparse";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import { CSV_PARSE_ERROR, INPUT_TOO_LARGE } from "../../core/error-codes";

const inputSchema = z.object({
  input: z.string().describe("CSV string to view"),
});

const optionsSchema = z.object({
  delimiter: z.string().max(1).default(",").describe("Field delimiter"),
  limit: z
    .number()
    .int()
    .min(1)
    .max(1000)
    .default(100)
    .describe("Max rows to show"),
  showLineNumbers: z.boolean().default(true).describe("Show line numbers"),
});

const outputSchema = z.object({
  output: z.string().describe("Formatted table view"),
  rowCount: z.number().describe("Total number of rows"),
  columnCount: z.number().describe("Number of columns"),
  columns: z.array(z.string()).describe("Column headers"),
  rows: z
    .array(z.array(z.string()))
    .describe("Visible records in source order"),
});

type Input = z.infer<typeof inputSchema>;
type Options = z.infer<typeof optionsSchema>;
type Output = z.infer<typeof outputSchema>;

/**
 * Format CSV as a readable table.
 */
function execute(input: Input, options?: Options): Output {
  const delimiter = options?.delimiter ?? ",";
  const limit = options?.limit ?? 100;
  const showLineNumbers = options?.showLineNumbers ?? true;

  const result = parse<string[]>(input.input, {
    delimiter,
    skipEmptyLines: true,
  });

  if (result.errors.length > 0) {
    throw createToolError({
      code: CSV_PARSE_ERROR,
      message: `CSV parse error: ${result.errors[0]?.message ?? "Unknown error"}`,
    });
  }

  const rows = result.data;
  if (rows.length === 0) {
    return {
      output: "(empty)",
      rowCount: 0,
      columnCount: 0,
      columns: [],
      rows: [],
    };
  }

  const {
    columns: headers,
    rows: dataRows,
    total: totalRows,
  } = gridFromRows(rows, true, limit);

  // A single wide record in an otherwise narrow CSV can turn into
  // millions of padded cells. Limit only the formatted preview.
  const cells = headers.length * (dataRows.length + 2);
  if (cells > 2_000_000 || headers.length > 32_768) {
    throw createToolError({
      code: INPUT_TOO_LARGE,
      message:
        "The table is too large to align. Lower the row limit or select fewer columns.",
    });
  }
  const maxPadding = Math.min(100, Math.floor(8_000_000 / cells));

  // Calculate column widths
  const widths = headers.map((h, i) => {
    const values = [h, ...dataRows.map((r) => r[i] ?? "")];
    // Bound alignment padding, never the actual cell. One long field should
    // not force every row to allocate the same amount of whitespace.
    return Math.min(maxPadding, Math.max(...values.map((v) => v.length)));
  });

  // Build table
  const lines: string[] = [];
  const lineNumWidth = showLineNumbers
    ? String(Math.min(totalRows, limit)).length + 2
    : 0;

  // Header row
  const headerLine = headers
    .map((h, i) => String(h).padEnd(widths[i] ?? 0))
    .join(" | ");
  if (showLineNumbers) {
    lines.push(" ".repeat(lineNumWidth) + "| " + headerLine);
  } else {
    lines.push(headerLine);
  }

  // Separator
  const separator = widths.map((w) => "-".repeat(w)).join("-+-");
  if (showLineNumbers) {
    lines.push("-".repeat(lineNumWidth) + "+-" + separator);
  } else {
    lines.push(separator);
  }

  // Data rows
  dataRows.forEach((row, index) => {
    const dataLine = headers
      .map((_, i) => String(row[i] ?? "").padEnd(widths[i] ?? 0))
      .join(" | ");
    if (showLineNumbers) {
      lines.push(
        String(index + 1).padStart(lineNumWidth - 1) + " | " + dataLine
      );
    } else {
      lines.push(dataLine);
    }
  });

  // Truncation notice
  if (totalRows > limit) {
    lines.push(`\n... (${totalRows - limit} more rows)`);
  }

  return {
    output: lines.join("\n"),
    rowCount: totalRows,
    columnCount: headers.length,
    columns: headers,
    rows: dataRows,
  };
}

/**
 * CSV Viewer tool.
 * Displays CSV data as a formatted table.
 */
export const csvViewer = defineTool({
  meta: {
    id: "csv/viewer",
    name: "CSV Viewer",
    description:
      "Search CSV rows, sort columns, and copy exact cell values. Choose a delimiter, set the preview limit, or copy an aligned text report.",
    category: "csv",
    tier: ToolTier.CLIENT,
    keywords: [
      "csv",
      "view",
      "table",
      "display",
      "format",
      "pretty",
      "print",
      "preview",
    ],
    ui: { outputRenderer: "code" },
    examples: [
      {
        title: "View employee CSV as aligned table",
        description:
          "Display a 2-row CSV with line numbers and padded column alignment",
        input: "name,age,city\nAlice,30,Portland\nBob,25,Seattle",
        output:
          '{"output":"   | name  | age | city    \\n---+-------+-----+---------\\n 1 | Alice | 30  | Portland\\n 2 | Bob   | 25  | Seattle ","rowCount":2,"columnCount":3,"columns":["name","age","city"]}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
