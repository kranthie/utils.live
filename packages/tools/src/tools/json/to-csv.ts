import type { Node } from "jsonc-parser";
import { z } from "zod";
import Papa from "papaparse";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import { INPUT_INVALID_FORMAT, LIMIT_SIZE } from "../../core/error-codes";
import { parseSourceTree } from "./parse-source-tree";
import { formatJsonSource } from "./format-source";

const inputSchema = z.object({
  input: z.string().describe("JSON array to convert to CSV"),
});

const outputSchema = z.object({
  output: z.string().describe("CSV string"),
  rowCount: z.number().describe("Number of data rows"),
  columnCount: z.number().describe("Number of columns"),
});

const optionsSchema = z.object({
  delimiter: z.string().max(1).default(",").describe("Column delimiter"),
  header: z.boolean().default(true).describe("Include header row"),
  quotes: z.boolean().default(true).describe("Quote all fields"),
  newline: z.enum(["LF", "CRLF"]).default("LF").describe("Newline character"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

function execute(input: Input, options?: Options): Output {
  const source = input.input;
  const root = parseSourceTree(source);
  if (root.type !== "array") {
    throw createToolError({
      code: INPUT_INVALID_FORMAT,
      message: "Input must be a JSON array",
    });
  }

  const columns = new Map<string, string>();
  const rows = (root.children ?? []).map((record, index) => {
    const row = new Map<string, string | null>();
    function addValue(node: Node, path: string[]): void {
      if (node.type === "object" && node.children?.length) {
        const seen = new Set<string>();
        for (const member of node.children) {
          const key = member.children![0]!.value as string;
          if (seen.has(key)) {
            throw createToolError({
              code: INPUT_INVALID_FORMAT,
              message: `Row ${index + 1} contains duplicate member ${JSON.stringify(key)}. Rename or remove one before converting to CSV.`,
            });
          }
          seen.add(key);
          addValue(member.children![1]!, [...path, key]);
        }
        return;
      }
      // An empty row contributes no headers. Keep nested empty objects as cells.
      if (!path.length) return;
      const header = path.join(".");
      const keyPath = JSON.stringify(path);
      const previous = columns.get(header);
      if (previous !== undefined && previous !== keyPath) {
        throw createToolError({
          code: INPUT_INVALID_FORMAT,
          message: `Ambiguous CSV column ${JSON.stringify(header)} in row ${index + 1}. Key paths ${previous} and ${keyPath} produce the same header. Rename one of the keys.`,
        });
      }
      columns.set(header, keyPath);
      const raw = source.slice(node.offset, node.offset + node.length);
      if (node.type === "string") row.set(header, node.value as string);
      else if (node.type === "null") row.set(header, null);
      else if (node.type === "array" || node.type === "object")
        row.set(header, formatJsonSource(raw, 0));
      else row.set(header, raw);
    }
    if (record.type === "array") {
      // Arrays used as rows retain their positional columns.
      record.children?.forEach((cell, i) => addValue(cell, [String(i)]));
    } else {
      addValue(record, record.type === "object" ? [] : ["value"]);
    }
    return row;
  });

  const fields = [...columns.keys()];
  // Sparse records can expand a small JSON file into billions of CSV cells.
  if (fields.length * rows.length > 5_000_000) {
    throw createToolError({
      code: LIMIT_SIZE,
      message: `This selection expands to ${rows.length} rows × ${fields.length} columns. Select fewer records or fields to stay within 5 million cells.`,
    });
  }
  const output = Papa.unparse(
    { fields, data: rows.map((row) => fields.map((key) => row.get(key))) },
    {
      delimiter: options?.delimiter ?? ",",
      header: options?.header ?? true,
      quotes: options?.quotes ?? true,
      newline: options?.newline === "CRLF" ? "\r\n" : "\n",
    }
  );
  return { output, rowCount: rows.length, columnCount: fields.length };
}

/**
 * JSON to CSV tool.
 * Converts JSON array to CSV format.
 */
export const jsonToCsv = defineTool({
  meta: {
    id: "json/to-csv",
    name: "JSON to CSV",
    description:
      "Free online JSON to CSV converter — convert a JSON array of objects to CSV format instantly in your browser. No data is stored. Configurable delimiter, quoting, and header row.",
    category: "json",
    subgroup: "Core",
    tier: ToolTier.CLIENT,
    keywords: ["json", "csv", "convert", "transform", "spreadsheet", "excel"],
    ui: {
      inputLanguage: "json",
      outputLanguage: "plaintext",
      downloadFormat: "csv",
    },
    examples: [
      {
        title: "Array of Objects",
        description: "Convert a JSON array of user objects to CSV format",
        input:
          '[{"name": "Alice", "age": 30, "city": "Portland"}, {"name": "Bob", "age": 25, "city": "Seattle"}]',
        output:
          '"name","age","city"\n"Alice","30","Portland"\n"Bob","25","Seattle"',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
