import { tableDefinitions } from "../sql/table-definitions";
import { scanSql, significantSql, maskSql } from "../sql/sql-tokens";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("SQL CREATE TABLE statements"),
});

const optionsSchema = z.object({
  preciseNumbersAsStrings: z
    .boolean()
    .default(false)
    .describe("Use strings for BIGINT, BIGSERIAL, DECIMAL and NUMERIC"),
  exportTypes: z.boolean().default(true).describe("Export all types"),
  nullableOptional: z
    .boolean()
    .default(true)
    .describe("Make nullable columns optional"),
  camelCase: z
    .boolean()
    .default(true)
    .describe("Convert column names to camelCase"),
});

const outputSchema = z.object({
  output: z.string().describe("Generated TypeScript interfaces"),
});

function toCamelCase(s: string): string {
  return s.replace(/_([a-z])/g, (_: string, c: string) => c.toUpperCase());
}

function toPascalCase(s: string): string {
  const camel = toCamelCase(s);
  return camel.charAt(0).toUpperCase() + camel.slice(1);
}

function sqlTypeToTs(sqlType: string): string {
  const upper = sqlType
    .toUpperCase()
    .replace(/\(.*\)/, "")
    .trim();
  switch (upper) {
    case "INT":
    case "INTEGER":
    case "SMALLINT":
    case "TINYINT":
    case "MEDIUMINT":
    case "BIGINT":
    case "SERIAL":
    case "BIGSERIAL":
    case "FLOAT":
    case "DOUBLE":
    case "DECIMAL":
    case "NUMERIC":
    case "REAL":
    case "DOUBLE PRECISION":
    case "MONEY":
    case "SMALLMONEY":
      return "number";
    case "BOOLEAN":
    case "BOOL":
    case "BIT":
      return "boolean";
    case "DATE":
    case "DATETIME":
    case "DATETIME2":
    case "TIMESTAMP":
    case "TIMESTAMPTZ":
    case "TIME":
    case "TIMETZ":
      return "Date";
    case "JSON":
    case "JSONB":
      return "Record<string, unknown>";
    case "UUID":
      return "string";
    case "BYTEA":
    case "BLOB":
    case "BINARY":
    case "VARBINARY":
    case "LONGBLOB":
    case "MEDIUMBLOB":
    case "TINYBLOB":
      return "Buffer";
    case "ARRAY":
      return "unknown[]";
    default:
      // VARCHAR, CHAR, TEXT, etc.
      return "string";
  }
}

function execute(
  input: z.infer<typeof inputSchema>,
  options?: z.infer<typeof optionsSchema>
): z.infer<typeof outputSchema> {
  const text = input.input.trim();
  if (!text) throw new Error("Input cannot be empty");

  const exportKw = (options?.exportTypes ?? true) ? "export " : "";
  const useCamelCase = options?.camelCase ?? true;
  const nullableOptional = options?.nullableOptional ?? true;

  const results = ["// Generated from SQL CREATE TABLE statements", ""];
  const interfaces = new Set<string>();
  const identifier = (text: string): string => {
    if (/^[\w$]+$/.test(text)) return text;
    if (/^["\x60[]/.test(text)) {
      const close = text.at(-1)!;
      return text.slice(1, -1).replaceAll(close + close, close);
    }
    throw new Error("Expected a column identifier in the table definition.");
  };

  for (const table of tableDefinitions(text)) {
    const interfaceName = toPascalCase(table.name);
    if (interfaces.has(interfaceName) || /^\d/.test(interfaceName))
      throw new Error(
        "Choose a unique table name that generates a valid interface. Check " +
          table.name +
          "."
      );
    interfaces.add(interfaceName);
    results.push(exportKw + "interface " + interfaceName + " {");
    const primary = new Set<string>();
    const names = new Set<string>();
    const columns = table.fields.map((line) => significantSql(scanSql(line)));
    for (const tokens of columns) {
      const i = tokens[0]!.text.toUpperCase() === "CONSTRAINT" ? 2 : 0;
      if (
        tokens[i]?.text.toUpperCase() === "PRIMARY" &&
        tokens[i + 1]?.text.toUpperCase() === "KEY"
      ) {
        const start = tokens.findIndex((t) => t.text === "(");
        if (start < 0)
          throw new Error(
            "List the primary key columns for " + table.name + "."
          );
        for (let j = start + 1; j < tokens.length; j++) {
          if (tokens[j - 1]!.text === "(" || tokens[j - 1]!.text === ",")
            primary.add(identifier(tokens[j]!.text));
        }
      }
    }
    for (const tokens of columns) {
      const name = tokens[0]!.text;
      if (
        /^(?:PRIMARY|FOREIGN|UNIQUE|INDEX|KEY|CONSTRAINT|CHECK|EXCLUDE)$/i.test(
          name
        )
      )
        continue;
      const col = identifier(name);
      const type = tokens[1]?.text.toUpperCase();
      if (!type || !/^[\w$]+$/.test(type))
        throw new Error(
          "Expected a SQL type for " + table.name + "." + col + "."
        );
      const field = useCamelCase ? toCamelCase(col) : col;
      if (names.has(field))
        throw new Error(
          "Duplicate property " +
            field +
            " in " +
            table.name +
            ". Check column names or turn off camelCase."
        );
      names.add(field);
      const modifiers = maskSql(
        scanSql(
          tokens
            .slice(2)
            .map((t) => t.text)
            .join(" ")
        )
      );
      const nullable = !(
        primary.has(col) ||
        /\b(?:NOT\s+NULL|PRIMARY\s+KEY)\b/i.test(modifiers) ||
        /^(?:BIG)?SERIAL$/.test(type)
      );
      const optional =
        nullableOptional &&
        nullable &&
        !/\b(?:DEFAULT|AUTO_INCREMENT|GENERATED)\b/i.test(modifiers);
      const precise =
        options?.preciseNumbersAsStrings &&
        /^(?:BIGINT|BIGSERIAL|DECIMAL|NUMERIC)$/.test(type);
      const dimensions = tokens.filter((t) => t.text === "[]").length;
      const tsType =
        (precise ? "string" : sqlTypeToTs(type)) + "[]".repeat(dimensions);
      const key = /^[a-z_$][\w$]*$/i.test(field)
        ? field
        : JSON.stringify(field);
      results.push(
        "  " +
          key +
          (optional ? "?" : "") +
          ": " +
          tsType +
          (nullable ? " | null" : "") +
          ";"
      );
    }
    if (!names.size)
      throw new Error("Expected a column in table " + table.name + ".");
    results.push("}", "");
  }
  return { output: results.join("\n").trimEnd() };
}

export const sqlToTypescript = defineTool({
  meta: {
    id: "code/sql-to-typescript",
    name: "SQL to TypeScript",
    description:
      "Free online SQL to TypeScript converter — generate TypeScript interfaces from CREATE TABLE statements with camelCase conversion, nullable types, and optional fields instantly in your browser. No data is stored.",
    category: "code",
    subgroup: "Version & Conversion",
    tier: ToolTier.CLIENT,
    keywords: [
      "sql",
      "typescript",
      "interface",
      "table",
      "codegen",
      "database",
    ],
    examples: [
      {
        title: "Generate TypeScript from SQL",
        description:
          "Convert a CREATE TABLE statement to a TypeScript interface",
        input:
          "CREATE TABLE users (\n  id SERIAL PRIMARY KEY,\n  name VARCHAR(100) NOT NULL,\n  email VARCHAR(255) NOT NULL,\n  created_at TIMESTAMP\n);",
        output:
          "// Generated from SQL CREATE TABLE statements\n\nexport interface Users {\n  id: number;\n  name: string;\n  email: string;\n  createdAt?: Date | null;\n}",
      },
    ],
    ui: { inputLanguage: "sql", outputLanguage: "typescript" },
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
