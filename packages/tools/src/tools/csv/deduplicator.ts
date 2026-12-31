import { z } from "zod";
import { csvDelimiter, readCsvRows, writeCsvRows } from "./records";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import { CSV_PARSE_ERROR } from "../../core/error-codes";

const inputSchema = z.object({
  input: z.string().describe("CSV string to deduplicate"),
});

const optionsSchema = z.object({
  delimiter: z.string().max(1).default(",").describe("Field delimiter"),
  keyColumns: z
    .array(z.string())
    .optional()
    .describe("Columns to use as duplicate key (all columns if not specified)"),
  keepFirst: z
    .boolean()
    .default(true)
    .describe("Keep first occurrence (false = keep last)"),
});

const outputSchema = z.object({
  output: z.string().describe("Deduplicated CSV"),
  originalCount: z.number().describe("Original row count"),
  uniqueCount: z.number().describe("Unique row count"),
  duplicatesRemoved: z.number().describe("Number of duplicates removed"),
});

type Input = z.infer<typeof inputSchema>;
type Options = z.infer<typeof optionsSchema>;
type Output = z.infer<typeof outputSchema>;

/**
 * Deduplicates CSV rows.
 */
function execute(input: Input, options?: Options): Output {
  const delimiter = csvDelimiter(input.input, options?.delimiter ?? ",");
  const keyColumns = options?.keyColumns;
  const keepFirst = options?.keepFirst ?? true;

  const rows = readCsvRows(input.input, delimiter);
  if (rows.length === 0) {
    return {
      output: "",
      originalCount: 0,
      uniqueCount: 0,
      duplicatesRemoved: 0,
    };
  }

  const headers = rows[0] ?? [];
  const dataRows = rows.slice(1);

  const folded = headers.map((name) => name.toLowerCase());
  const indices = keyColumns?.map((column) => {
    const name = column.toLowerCase();
    const index = folded.indexOf(name);
    if (index < 0 || folded.lastIndexOf(name) !== index) {
      throw createToolError({
        code: CSV_PARSE_ERROR,
        message: `Key column ${JSON.stringify(column)} is ${index < 0 ? "missing" : "ambiguous"}. Choose a unique header from the first row.`,
      });
    }
    return index;
  });

  // Encode the entire tuple so a character inside one field can never
  // masquerade as a separator. Without keys, include even extra fields.
  const seen = new Map<string, number>();
  dataRows.forEach((row, index) => {
    if (indices?.some((i) => i >= row.length)) {
      throw createToolError({
        code: CSV_PARSE_ERROR,
        message: `Data row ${index + 1} is missing a key column. Check its field count.`,
      });
    }
    const key = JSON.stringify(
      indices?.length ? indices.map((i) => row[i]) : row
    );
    if (!keepFirst || !seen.has(key)) seen.set(key, index);
  });
  const uniqueIndices = [...seen.values()];
  if (!keepFirst) uniqueIndices.sort((a, b) => a - b);
  const output = writeCsvRows(
    [headers, ...uniqueIndices.map((i) => dataRows[i]!)],
    {
      delimiter,
      newline: "\n",
    }
  );
  return {
    output,
    originalCount: dataRows.length,
    uniqueCount: uniqueIndices.length,
    duplicatesRemoved: dataRows.length - uniqueIndices.length,
  };
}

/**
 * CSV Deduplicator tool.
 * Removes duplicate rows from CSV data.
 */
export const csvDeduplicator = defineTool({
  meta: {
    id: "csv/deduplicator",
    name: "CSV Deduplicator",
    description:
      "Free online CSV deduplicator — remove duplicate rows from CSV data instantly in your browser. No data is stored. Supports key-column matching, keep-first or keep-last strategies, custom delimiters, and quoted fields.",
    category: "csv",
    tier: ToolTier.CLIENT,
    keywords: [
      "csv",
      "deduplicate",
      "unique",
      "remove",
      "duplicates",
      "distinct",
      "rows",
      "clean",
    ],
    ui: { outputRenderer: "code" },
    examples: [
      {
        title: "Remove exact duplicate rows from user data",
        description:
          "Deduplicate a CSV with one fully repeated row (alice@example.com appears twice)",
        input:
          "email,name,plan\nalice@example.com,Alice,pro\nbob@example.com,Bob,free\ncharlie@example.com,Charlie,pro\nalice@example.com,Alice,pro\nbob@example.com,Bob,enterprise",
        output:
          '{"output":"email,name,plan\\nalice@example.com,Alice,pro\\nbob@example.com,Bob,free\\ncharlie@example.com,Charlie,pro\\nbob@example.com,Bob,enterprise","originalCount":5,"uniqueCount":4,"duplicatesRemoved":1}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
