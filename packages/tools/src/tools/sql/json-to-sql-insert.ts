import { parseSourceTree } from "../json/parse-source-tree";
import { formatJsonSource } from "../json/format-source";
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
  input: z.string().describe("JSON array of objects to convert"),
});
const optionsSchema = z.object({
  tableName: z.string().default("my_table").describe("Table name"),
  dialect: insertDialect,
  batchSize: z
    .number()
    .int()
    .min(1)
    .max(1000)
    .default(100)
    .describe("Rows per INSERT statement"),
});
const outputSchema = z.object({
  output: z.string().describe("SQL INSERT statements"),
});

export function renderJsonInsert(
  input: z.infer<typeof inputSchema>,
  options?: z.infer<typeof optionsSchema>
): z.infer<typeof outputSchema> {
  const text = input.input.trim();
  if (!text) throw new Error("Input cannot be empty");
  const table = options?.tableName ?? "my_table";
  const dialect = options?.dialect ?? "standard";
  const batchSize = options?.batchSize ?? 100;

  const root = parseSourceTree(text, 200_000);
  const records = root.type === "array" ? (root.children ?? []) : [root];
  if (!records.length) throw new Error("No data to convert");
  const keys = new Set<string>();
  const data = records.map((row, index) => {
    if (row.type !== "object")
      throw new Error("Row " + (index + 1) + " must be a JSON object.");
    const values = new Map<string, string>();
    for (const member of row.children ?? []) {
      const [key, node] = member.children!;
      const name = key!.value as string;
      if (values.has(name))
        throw new Error(
          "Duplicate column " +
            JSON.stringify(name) +
            " in row " +
            (index + 1) +
            "."
        );
      keys.add(name);
      const raw = text.slice(node!.offset, node!.offset + node!.length);
      let literal: string;
      switch (node!.type) {
        case "null":
          literal = "NULL";
          break;
        case "number":
          literal = raw;
          break;
        case "boolean":
          literal = dialect === "postgresql" ? raw : raw === "true" ? "1" : "0";
          break;
        case "string":
          literal = insertString(node!.value as string, dialect);
          break;
        default:
          literal = insertString(formatJsonSource(raw, 0), dialect);
      }
      values.set(name, literal);
    }
    return values;
  });
  if (!keys.size) throw new Error("Provide at least one column to insert.");
  if (keys.size * data.length > 2_000_000)
    throw new Error(
      "This export exceeds two million cells. Split the input into smaller groups with similar columns."
    );
  const columns = [...keys];
  const quotedCols = columns
    .map((name) => insertName(name, dialect))
    .join(", ");
  const statements: string[] = [];
  for (let i = 0; i < data.length; i += batchSize) {
    const batch = data.slice(i, i + batchSize);
    const values = batch.map((row) => {
      const vals = columns.map((c) => row.get(c) ?? "NULL");
      return `(${vals.join(", ")})`;
    });
    statements.push(
      `INSERT INTO ${insertTable(table, dialect)} (${quotedCols})\nVALUES\n  ${values.join(",\n  ")};`
    );
  }

  return { output: statements.join("\n\n") };
}

export const jsonToSqlInsert = defineTool({
  meta: {
    id: "sql/json-to-sql-insert",
    name: "JSON to SQL INSERT",
    description:
      "Free online JSON to SQL INSERT converter — transform JSON arrays or objects into SQL INSERT statements instantly in your browser. No data is stored. Auto-detects column names from JSON keys and handles nested values.",
    category: "sql",
    subgroup: "Data Conversion",
    tier: ToolTier.CLIENT,
    keywords: ["json", "sql", "insert", "convert", "generate"],
    ui: { inputLanguage: "json", outputLanguage: "sql" },
    examples: [
      {
        title: "Users JSON to SQL",
        description:
          "Convert a JSON array of user objects into SQL INSERT statements",
        input:
          '[{"name": "Alice", "email": "alice@example.com", "age": 30}, {"name": "Bob", "email": "bob@example.com", "age": 25}]',
        output:
          "INSERT INTO my_table (name, email, age)\nVALUES\n  ('Alice', 'alice@example.com', 30),\n  ('Bob', 'bob@example.com', 25);",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute: renderJsonInsert,
});
