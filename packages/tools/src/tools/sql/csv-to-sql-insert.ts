import { readCsvRows } from "../csv/records";
import {
  insertDialect,
  insertName,
  insertString,
  insertTable,
} from "./insert-values";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("CSV data to convert"),
});
const optionsSchema = z.object({
  tableName: z.string().default("my_table").describe("Table name"),
  delimiter: z.string().default(",").describe("CSV delimiter"),
  dialect: insertDialect,
  inferNumbers: z
    .boolean()
    .default(true)
    .describe(
      "Write decimal values as numbers. Codes with leading zeros remain text."
    ),
  nullValues: z
    .enum(["empty-and-null", "empty", "none"])
    .default("empty-and-null")
    .describe(
      "Convert blank fields and NULL, only blank fields, or neither to SQL NULL"
    ),
  hasHeader: z.boolean().default(true).describe("First row is header"),
});
const outputSchema = z.object({
  output: z.string().describe("SQL INSERT statements"),
});

function execute(
  input: z.infer<typeof inputSchema>,
  options?: z.infer<typeof optionsSchema>
): z.infer<typeof outputSchema> {
  if (!input.input.trim()) throw new Error("Input cannot be empty");
  const dialect = options?.dialect ?? "standard";
  const table = insertTable(options?.tableName ?? "my_table", dialect);
  const delimiter =
    options?.delimiter === "\\t" ? "\t" : (options?.delimiter ?? ",");
  if (!delimiter || /["\r\n]/.test(delimiter))
    throw new Error(
      "Choose a nonempty delimiter without quotes or line breaks."
    );
  const rows = readCsvRows(input.input, delimiter);
  const header = options?.hasHeader ?? true;
  const columns = header
    ? (rows.shift() ?? []).map((c) => c.trim())
    : (rows[0] ?? []).map((_, i) => "col" + (i + 1));
  if (!rows.length) throw new Error("No data rows found");
  if (new Set(columns).size !== columns.length)
    throw new Error("Rename duplicate CSV columns before exporting.");
  const names = columns.map((c) => insertName(c, dialect));
  const nulls = options?.nullValues ?? "empty-and-null";
  const values = rows.map((row, i) => {
    if (row.length !== names.length)
      throw new Error(
        "CSV data row " +
          (i + 1) +
          " has " +
          row.length +
          " fields. Expected " +
          names.length +
          "."
      );
    const cells = row.map((value) => {
      if (
        (nulls !== "none" && value === "") ||
        (nulls === "empty-and-null" && /^null$/i.test(value))
      )
        return "NULL";
      if (
        (options?.inferNumbers ?? true) &&
        /^-?(?:0|[1-9]\d*)(?:\.\d+)?$/.test(value)
      )
        return value;
      return insertString(value, dialect);
    });
    return "(" + cells.join(", ") + ")";
  });
  const output = `INSERT INTO ${table} (${names.join(", ")})\nVALUES\n  ${values.join(",\n  ")};`;
  return { output };
}

export const csvToSqlInsert = defineTool({
  meta: {
    id: "sql/csv-to-sql-insert",
    name: "CSV to SQL INSERT",
    description:
      "Free online CSV to SQL INSERT converter — transform CSV data into SQL INSERT statements instantly in your browser. No data is stored. Handles quoted values, custom table names, and generates properly escaped SQL.",
    category: "sql",
    subgroup: "Data Conversion",
    tier: ToolTier.CLIENT,
    keywords: ["csv", "sql", "insert", "convert", "import"],
    ui: { outputLanguage: "sql" },
    examples: [
      {
        title: "Employee Data",
        description: "Convert CSV employee data into SQL INSERT statements",
        input: "name,age,department\nAlice,30,Engineering\nBob,25,Marketing",
        output:
          "INSERT INTO my_table (name, age, department)\nVALUES\n  ('Alice', 30, 'Engineering'),\n  ('Bob', 25, 'Marketing');",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
