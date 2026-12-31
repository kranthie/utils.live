import { z } from "zod";
import { readCsvTable, indexByKey, writeCsvRows } from "./records";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import { CSV_PARSE_ERROR, LIMIT_SIZE } from "../../core/error-codes";

const inputSchema = z.object({
  input1: z.string().describe("First CSV string"),
  input2: z.string().describe("Second CSV string"),
});

const outputSchema = z.object({
  output: z.string().describe("Merged CSV string"),
  rowCount: z.number().describe("Total number of rows"),
  columnCount: z.number().describe("Number of columns"),
});

const optionsSchema = z.object({
  header: z.boolean().default(true).describe("First row is header"),
  delimiter: z.string().max(1).default(",").describe("Column delimiter"),
  strategy: z
    .enum(["append", "union", "join"])
    .default("append")
    .describe("Merge strategy"),
  joinColumn: z
    .string()
    .optional()
    .describe(
      "Unique column with a nonblank key in each input (for join strategy)"
    ),
  deduplicateRows: z.boolean().default(false).describe("Remove duplicate rows"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

/**
 * Merges two CSV files.
 */
function execute(input: Input, options?: Options): Output {
  const header = options?.header ?? true;
  const delimiter = options?.delimiter ?? ",";
  const strategy = options?.strategy ?? "append";
  const joinColumn = options?.joinColumn;
  const deduplicateRows = options?.deduplicateRows ?? false;

  const first = readCsvTable(input.input1, delimiter, header, "First CSV");
  const second = readCsvTable(input.input2, delimiter, header, "Second CSV");
  const columns = [...new Set([...first.columns, ...second.columns])];
  let merged = [...first.rows, ...second.rows];

  if (
    strategy === "append" &&
    first.columns.length &&
    second.columns.length &&
    (columns.length !== first.columns.length ||
      columns.length !== second.columns.length)
  ) {
    throw createToolError({
      code: CSV_PARSE_ERROR,
      message:
        "Append needs matching columns. Choose Union to keep columns that occur in only one input.",
    });
  }

  if (strategy === "join") {
    if (!joinColumn) {
      throw createToolError({
        code: CSV_PARSE_ERROR,
        message: "joinColumn is required for join strategy",
      });
    }
    const left = indexByKey(first, joinColumn);
    const right = indexByKey(second, joinColumn);
    const rightColumns = new Set(second.columns);
    const shared = first.columns.filter(
      (name) => name !== joinColumn && rightColumns.has(name)
    );
    merged = first.rows.map((row, index) => {
      const match = right.get(row[joinColumn]!);
      if (match === undefined) return row;
      const other = second.rows[match]!;
      const conflict = shared.find((name) => row[name] !== other[name]);
      if (conflict !== undefined) {
        throw createToolError({
          code: CSV_PARSE_ERROR,
          message: `Conflicting column ${JSON.stringify(conflict)} at first CSV data row ${index + 1} and second CSV data row ${match + 1}. Rename the column in one input to keep both values.`,
        });
      }
      return { ...row, ...other };
    });
    for (const row of second.rows) {
      if (!left.has(row[joinColumn]!)) merged.push(row);
    }
  }

  // Derive the layout from both header records, even when the first row has
  // no match in the other input. Always serialize in that same column order.
  if (merged.length * columns.length > 5_000_000) {
    throw createToolError({
      code: LIMIT_SIZE,
      message: `This merge expands to ${merged.length} rows × ${columns.length} columns. Select fewer rows or columns to stay within 5 million cells.`,
    });
  }
  const seen = new Set<string>();
  const data: string[][] = header && columns.length ? [columns] : [];
  for (const row of merged) {
    const cells = columns.map((name) =>
      Object.hasOwn(row, name) ? row[name]! : ""
    );
    if (deduplicateRows) {
      const key = JSON.stringify(cells);
      if (seen.has(key)) continue;
      seen.add(key);
    }
    data.push(cells);
  }
  return {
    output: writeCsvRows(data, { delimiter }),
    rowCount: data.length - (header && columns.length ? 1 : 0),
    columnCount: columns.length,
  };
}

/**
 * CSV Merge tool.
 * Merges two CSV files with configurable strategies.
 */
export const csvMerge = defineTool({
  meta: {
    id: "csv/merge",
    name: "CSV Merge",
    description:
      "Free online CSV merge tool — combine two CSV files into one instantly in your browser. No data is stored. Supports append, union (different columns), and join strategies with optional deduplication.",
    category: "csv",
    tier: ToolTier.CLIENT,
    keywords: [
      "csv",
      "merge",
      "combine",
      "join",
      "concat",
      "append",
      "union",
      "deduplicate",
    ],
    ui: { outputRenderer: "code" },
    examples: [
      {
        title: "Append two user lists",
        description:
          "Concatenate two CSV files with the same columns into one combined file",
        input: {
          input1:
            "id,name,email\n1,Alice,alice@example.com\n2,Bob,bob@example.com",
          input2:
            "id,name,email\n3,Carol,carol@example.com\n4,Dave,dave@example.com",
        },
        output:
          '{"output":"id,name,email\\r\\n1,Alice,alice@example.com\\r\\n2,Bob,bob@example.com\\r\\n3,Carol,carol@example.com\\r\\n4,Dave,dave@example.com","rowCount":4,"columnCount":3}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
