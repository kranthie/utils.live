import { renderJsonInsert } from "./json-to-sql-insert";
import { insertTable } from "./insert-values";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  table: z.string().default("my_table").describe("Table name"),
  operation: z
    .enum(["select", "insert", "update", "delete"])
    .default("select")
    .describe("SQL operation"),
  columns: z.string().default("*").describe("Comma-separated column names"),
  where: z
    .string()
    .default("")
    .describe("WHERE conditions, such as id = 1 AND status = 'active'"),
  orderBy: z
    .string()
    .default("")
    .describe("ORDER BY columns (e.g. 'created_at DESC')"),
  limit: z.number().int().nonnegative().optional().describe("LIMIT rows"),
  offset: z.number().int().nonnegative().optional().describe("OFFSET rows"),
  groupBy: z.string().default("").describe("GROUP BY columns"),
  having: z.string().default("").describe("HAVING conditions"),
  joins: z
    .string()
    .default("")
    .describe(
      "JOIN clause (e.g. 'INNER JOIN orders ON users.id = orders.user_id')"
    ),
  values: z
    .string()
    .default("")
    .describe(
      'Values for INSERT (JSON format, e.g. \'{"name": "John", "age": 30}\')'
    ),
  setValues: z
    .string()
    .default("")
    .describe("SET assignments, such as name = 'John', age = 30"),
  dialect: z
    .enum(["standard", "mysql", "postgresql", "sqlite"])
    .default("standard")
    .describe("SQL dialect"),
  distinct: z.boolean().default(false).describe("Use SELECT DISTINCT"),
});
const outputSchema = z.object({
  output: z.string().describe("Generated SQL query"),
});

function execute(
  input: z.infer<typeof inputSchema>
): z.infer<typeof outputSchema> {
  const table = input.table.trim() || "my_table";
  const dialect = input.dialect;
  const qt = (n: string): string => insertTable(n, dialect);

  if (input.operation === "select") {
    const cols = input.distinct ? `DISTINCT ${input.columns}` : input.columns;
    let sql = `SELECT ${cols}\nFROM ${qt(table)}`;
    if (input.joins) sql += `\n${input.joins}`;
    if (input.where) sql += `\nWHERE ${input.where}`;
    if (input.groupBy) sql += `\nGROUP BY ${input.groupBy}`;
    if (input.having) sql += `\nHAVING ${input.having}`;
    if (input.orderBy) sql += `\nORDER BY ${input.orderBy}`;
    if (input.limit !== undefined) sql += `\nLIMIT ${input.limit}`;
    if (input.offset !== undefined && input.limit === undefined) {
      if (dialect === "sqlite") sql += "\nLIMIT -1";
      if (dialect === "mysql") sql += "\nLIMIT 18446744073709551615";
    }
    if (input.offset !== undefined) sql += `\nOFFSET ${input.offset}`;
    return { output: sql + ";" };
  }

  if (input.operation === "insert") {
    if (!input.values.trim())
      throw new Error("Provide a JSON object or array of objects for INSERT.");
    if (/^\s*[[{]/.test(input.values))
      return renderJsonInsert(
        { input: input.values },
        { tableName: table, dialect, batchSize: 100 }
      );
    if (input.columns.trim() === "*")
      throw new Error(
        "Specify columns for an SQL value list, or enter JSON with field names."
      );
    return {
      output:
        "INSERT INTO " +
        qt(table) +
        " (" +
        input.columns +
        ")\nVALUES (" +
        input.values +
        ");",
    };
  }

  if (input.operation === "update") {
    if (!input.setValues.trim())
      throw new Error("Enter at least one assignment for SET.");
    let sql = "UPDATE " + qt(table) + "\nSET " + input.setValues.trim();
    if (input.where) sql += `\nWHERE ${input.where}`;
    return { output: sql + ";" };
  }

  if (input.operation === "delete") {
    let sql = `DELETE FROM ${qt(table)}`;
    if (input.where) sql += `\nWHERE ${input.where}`;
    return { output: sql + ";" };
  }

  return { output: "" };
}

export const sqlQueryBuilder = defineTool({
  meta: {
    id: "sql/sql-query-builder",
    name: "SQL Query Builder",
    description:
      "Free online SQL query builder — construct SELECT, INSERT, UPDATE, and DELETE queries from parameters with dialect support for MySQL, PostgreSQL, and SQLite instantly in your browser. No data is stored.",
    category: "sql",
    subgroup: "SQL Core",
    tier: ToolTier.CLIENT,
    keywords: [
      "sql",
      "query",
      "builder",
      "generator",
      "select",
      "insert",
      "update",
      "delete",
    ],
    examples: [
      {
        title: "Build SELECT with Filter",
        description: "Build a SELECT query with WHERE clause and ORDER BY",
        input: {
          table: "users",
          operation: "select",
          columns: "name, email",
          where: "active = true",
          orderBy: "name",
          limit: 20,
        },
        output:
          "SELECT name, email\nFROM users\nWHERE active = true\nORDER BY name\nLIMIT 20;",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
