import { scanSql, maskSql } from "./sql-tokens";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("SQL query to validate"),
});

const outputSchema = z.object({
  valid: z.boolean().describe("Whether the SQL syntax is valid"),
  errors: z
    .array(
      z.object({
        message: z.string(),
        position: z.number().optional(),
        line: z.number().optional(),
        column: z.number().optional(),
      })
    )
    .describe("List of syntax errors found"),
  warnings: z
    .array(
      z.object({
        message: z.string(),
        position: z.number().optional(),
      })
    )
    .describe("List of warnings"),
  statementCount: z.number().describe("Number of SQL statements found"),
  statementTypes: z.array(z.string()).describe("Types of statements found"),
});

const optionsSchema = z.object({
  dialect: z
    .enum(["standard", "mysql", "postgresql", "sqlite"])
    .default("standard")
    .describe("SQL dialect for validation"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

interface ValidationError {
  message: string;
  position?: number;
  line?: number;
  column?: number;
}

interface ValidationWarning {
  message: string;
  position?: number;
}

/**
 * Gets line and column from a position in the input string.
 */
function getLineCol(
  sql: string,
  pos: number
): { line: number; column: number } {
  const lines = sql.substring(0, pos).split(/\r\n?|\n/);
  return {
    line: lines.length,
    column: (lines[lines.length - 1]?.length ?? 0) + 1,
  };
}

/**
 * Validates SQL syntax.
 */
function execute(input: Input, options?: Options): Output {
  const sql = input.input;
  const dialect = options?.dialect ?? "standard";

  const errors: ValidationError[] = [];
  const warnings: ValidationWarning[] = [];
  const statementTypes: string[] = [];

  if (!sql.trim()) {
    return {
      valid: false,
      errors: [{ message: "SQL input is empty" }],
      warnings: [],
      statementCount: 0,
      statementTypes: [],
    };
  }

  const tokens = scanSql(sql);
  for (const t of tokens) {
    if (t.unclosed)
      errors.push({
        message:
          t.kind === "block"
            ? "Unclosed multi-line comment"
            : "Unclosed string literal or quoted identifier",
        position: t.offset,
        ...getLineCol(sql, t.offset),
      });
  }
  let statementCount = 0;
  let start = 0;
  for (const masked of maskSql(tokens).split(";")) {
    const offset = start + masked.length - masked.trimStart().length;
    start += masked.length + 1;
    const trimmed = masked.trim();
    if (!trimmed) continue;
    statementCount++;
    const result = validateStatement(trimmed, sql, offset, dialect);
    errors.push(...result.errors);
    warnings.push(...result.warnings);
    if (result.type) statementTypes.push(result.type);
  }
  if (!statementCount && !errors.length)
    errors.push({ message: "No SQL statements found." });
  return {
    valid: errors.length === 0,
    errors,
    warnings,
    statementCount,
    statementTypes,
  };
}

/**
 * Validates a single SQL statement.
 */
function validateStatement(
  stmt: string,
  fullSql: string,
  offset: number,
  dialect: string
): {
  errors: ValidationError[];
  warnings: ValidationWarning[];
  type: string | null;
} {
  const errors: ValidationError[] = [];
  const warnings: ValidationWarning[] = [];
  const upper = stmt.toUpperCase().replace(/\s+/g, " ").trim();

  // Detect statement type
  let type: string | null = null;
  if (upper.startsWith("SELECT")) type = "SELECT";
  else if (upper.startsWith("INSERT")) type = "INSERT";
  else if (upper.startsWith("UPDATE")) type = "UPDATE";
  else if (upper.startsWith("DELETE")) type = "DELETE";
  else if (upper.startsWith("CREATE TABLE")) type = "CREATE TABLE";
  else if (upper.startsWith("CREATE INDEX")) type = "CREATE INDEX";
  else if (upper.startsWith("CREATE VIEW")) type = "CREATE VIEW";
  else if (upper.startsWith("CREATE")) type = "CREATE";
  else if (upper.startsWith("ALTER")) type = "ALTER";
  else if (upper.startsWith("DROP")) type = "DROP";
  else if (upper.startsWith("WITH")) type = "WITH (CTE)";
  else if (upper.startsWith("TRUNCATE")) type = "TRUNCATE";
  else if (upper.startsWith("GRANT")) type = "GRANT";
  else if (upper.startsWith("REVOKE")) type = "REVOKE";
  else if (upper.startsWith("BEGIN") || upper.startsWith("START"))
    type = "TRANSACTION";
  else if (upper.startsWith("COMMIT")) type = "COMMIT";
  else if (upper.startsWith("ROLLBACK")) type = "ROLLBACK";
  else if (upper.startsWith("EXPLAIN")) type = "EXPLAIN";
  else {
    const { line, column } = getLineCol(fullSql, offset);
    errors.push({
      message: `Unrecognized statement type: "${stmt.split(/\s/)[0]}"`,
      position: offset,
      line,
      column,
    });
  }

  // Strings and comments are already masked. Ignore nested WHERE clauses
  // when checking whether an UPDATE or DELETE filters its target rows.
  const openings: number[] = [];
  const top: string[] = [];
  for (let i = 0; i < stmt.length; i++) {
    const ch = stmt[i]!;
    if (ch === "(") openings.push(i);
    if (ch === ")" && openings.pop() === undefined) {
      const position = offset + i;
      errors.push({
        message: "Unexpected closing parenthesis",
        position,
        ...getLineCol(fullSql, position),
      });
      break;
    }
    if (!openings.length) top.push(ch);
  }
  if (openings.length) {
    const position = offset + openings[0]!;
    errors.push({
      message:
        "Unmatched opening parenthesis (" + openings.length + " unclosed)",
      position,
      ...getLineCol(fullSql, position),
    });
  }
  const topLevel = top.join("");
  // Statement-specific validation
  if (type === "SELECT") {
    if (!/\bFROM\b/i.test(topLevel) && !upper.includes("(")) {
      // SELECT without FROM is valid (e.g., SELECT 1), but warn
      if (/SELECT\s+\*/.test(upper)) {
        warnings.push({
          message: "SELECT * without FROM clause",
          position: offset,
        });
      }
    }
  }

  if (type === "INSERT") {
    if (
      !/\bVALUES\b/i.test(topLevel) &&
      !/\bSELECT\b/i.test(topLevel) &&
      !upper.includes("DEFAULT VALUES")
    ) {
      errors.push({
        message: "INSERT statement missing VALUES or SELECT clause",
        position: offset,
      });
    }
  }

  if (type === "UPDATE") {
    if (!/\bSET\b/i.test(topLevel)) {
      errors.push({
        message: "UPDATE statement missing SET clause",
        position: offset,
      });
    }
    if (!/\bWHERE\b/i.test(topLevel)) {
      warnings.push({
        message: "UPDATE without WHERE clause will affect all rows",
        position: offset,
      });
    }
  }

  if (type === "DELETE") {
    if (!/\bFROM\b/i.test(topLevel)) {
      if (dialect !== "mysql") {
        errors.push({
          message: "DELETE statement missing FROM clause",
          position: offset,
        });
      }
    }
    if (!/\bWHERE\b/i.test(topLevel)) {
      warnings.push({
        message: "DELETE without WHERE clause will remove all rows",
        position: offset,
      });
    }
  }

  return { errors, warnings, type };
}

/**
 * SQL Validator tool.
 * Checks SQL syntax for common errors.
 */
export const sqlValidator = defineTool({
  meta: {
    id: "sql/validator",
    name: "SQL Validator",
    description:
      "Free online SQL validator — check SQL queries for syntax errors, missing clauses, and common issues like DELETE without WHERE instantly in your browser. No data is stored. Reports statement count, types, and warnings.",
    category: "sql",
    subgroup: "SQL Core",
    tier: ToolTier.CLIENT,
    keywords: ["sql", "validate", "check", "syntax", "lint"],
    examples: [
      {
        title: "Validate Query",
        description: "Check a SQL query for syntax errors and common issues",
        input:
          "SELECT name FROM users WHERE active = true; DELETE FROM orders;",
        output:
          '{\n  "valid": true,\n  "errors": [],\n  "warnings": [\n    {\n      "message": "DELETE without WHERE clause will remove all rows",\n      "position": 44\n    }\n  ],\n  "statementCount": 2,\n  "statementTypes": [\n    "SELECT",\n    "DELETE"\n  ]\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
