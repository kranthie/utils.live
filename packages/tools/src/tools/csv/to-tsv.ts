import { z } from "zod";
import { readCsvRows } from "./records";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("CSV string to convert to TSV"),
});

const optionsSchema = z.object({
  inputDelimiter: z.string().max(1).default(",").describe("Input delimiter"),
  escapeMode: z
    .enum(["escape", "remove", "space"])
    .default("escape")
    .describe(
      "How to handle tabs and line breaks. Escape also doubles literal backslashes."
    ),
});

const outputSchema = z.object({
  output: z.string().describe("TSV string"),
  rowCount: z.number().describe("Number of rows"),
});

type Input = z.infer<typeof inputSchema>;
type Options = z.infer<typeof optionsSchema>;
type Output = z.infer<typeof outputSchema>;

/** Keep one physical line per record. Escape literal backslashes first so
 * original escape-like strings are distinct from actual control characters.
 */
function encodeCell(value: string, mode: Options["escapeMode"]): string {
  if (mode === "escape") {
    return value
      .replace(/\\/g, "\\\\")
      .replace(/\t/g, "\\t")
      .replace(/\r/g, "\\r")
      .replace(/\n/g, "\\n");
  }
  return value.replace(/\r\n|[\t\r\n]/g, mode === "space" ? " " : "");
}

/**
 * Converts CSV to TSV (tab-separated values).
 */
function execute(input: Input, options?: Options): Output {
  const inputDelimiter = options?.inputDelimiter ?? ",";
  const escapeMode = options?.escapeMode ?? "escape";

  const rows = readCsvRows(input.input, inputDelimiter);
  if (rows.length === 0) {
    return { output: "", rowCount: 0 };
  }

  const lines = rows.map((row) =>
    row.map((cell) => encodeCell(cell, escapeMode)).join("\t")
  );

  return {
    output: lines.join("\n"),
    rowCount: rows.length,
  };
}

/**
 * CSV to TSV converter tool.
 * Converts CSV to tab-separated values.
 */
export const csvToTsv = defineTool({
  meta: {
    id: "csv/to-tsv",
    name: "CSV to TSV",
    description:
      "Free online CSV to TSV converter — convert comma-separated values to tab-separated values instantly in your browser. No data is stored. Handles embedded tabs via escape, remove, or space replacement modes.",
    category: "csv",
    tier: ToolTier.CLIENT,
    keywords: [
      "csv",
      "tsv",
      "convert",
      "tab",
      "separated",
      "spreadsheet",
      "clipboard",
    ],
    ui: { outputRenderer: "code" },
    examples: [
      {
        title: "Convert employee CSV to TSV",
        description:
          "Replace comma delimiters with tabs for spreadsheet pasting",
        input: "name,age,department\nAlice,30,Engineering\nBob,25,Marketing",
        output:
          '{"output":"name\\tage\\tdepartment\\nAlice\\t30\\tEngineering\\nBob\\t25\\tMarketing","rowCount":3}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
