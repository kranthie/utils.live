import { scanSql, type SqlToken } from "./sql-tokens";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import { EXEC_FAILED } from "../../core/error-codes";

const inputSchema = z.object({
  input: z.string().describe("SQL query to minify"),
});

const outputSchema = z.object({
  output: z.string().describe("Minified SQL query"),
  originalLength: z.number().describe("Original character count"),
  minifiedLength: z.number().describe("Minified character count"),
  savings: z.string().describe("Percentage of characters saved"),
});

const optionsSchema = z.object({
  removeComments: z.boolean().default(true).describe("Remove SQL comments"),
  preserveStrings: z
    .boolean()
    .default(true)
    .describe("Preserve original whitespace inside string values"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

/**
 * Minifies a SQL query by removing unnecessary whitespace and optionally comments.
 */
function execute(input: Input, options?: Options): Output {
  const sql = input.input;
  if (!sql.trim()) {
    throw createToolError({
      code: EXEC_FAILED,
      message: "SQL input is empty",
    });
  }

  const removeComments = options?.removeComments ?? true;
  const originalLength = sql.length;

  let output = "";
  let previous: SqlToken | undefined;
  let space = "";
  for (const token of scanSql(sql)) {
    if (token.unclosed)
      throw new Error(
        "Unclosed quote or comment at position " + (token.offset + 1) + "."
      );
    if (token.kind === "space") {
      if (/[\r\n]/.test(token.text)) space = "\n";
      else if (!space) space = " ";
      continue;
    }
    // Keep optimizer hints and executable comments, which can change the query.
    if (
      removeComments &&
      (token.kind === "line" || token.kind === "block") &&
      !/^\/\*[!+]/.test(token.text)
    ) {
      if (!space) space = " ";
      continue;
    }
    if (
      previous?.kind === "line" ||
      (space === "\n" && previous?.kind === "string" && token.kind === "string")
    )
      output += "\n";
    else if (
      space &&
      previous &&
      previous.text !== "(" &&
      ![",", ")", ";"].includes(token.text)
    )
      output += " ";
    output +=
      token.kind === "string" && options?.preserveStrings === false
        ? token.text.replace(/\s+/g, " ")
        : token.text;
    previous = token;
    space = "";
  }

  const minifiedLength = output.length;
  const savingsPercent =
    originalLength > 0
      ? (((originalLength - minifiedLength) / originalLength) * 100).toFixed(1)
      : "0.0";

  return {
    output,
    originalLength,
    minifiedLength,
    savings: `${savingsPercent}%`,
  };
}

/**
 * SQL Minifier tool.
 * Removes unnecessary whitespace from SQL queries.
 */
export const sqlMinify = defineTool({
  meta: {
    id: "sql/minify",
    name: "SQL Minifier",
    description:
      "Free online SQL minifier — compress SQL queries by removing whitespace, comments, and unnecessary formatting instantly in your browser. No data is stored. Preserves string literals and query semantics.",
    category: "sql",
    subgroup: "SQL Core",
    tier: ToolTier.CLIENT,
    keywords: ["sql", "minify", "compress", "whitespace", "compact"],
    examples: [
      {
        title: "Minify SELECT Query",
        description:
          "Remove unnecessary whitespace and comments from a SQL query",
        input:
          "SELECT\n  name,\n  email\nFROM\n  users\nWHERE\n  active = true\n  -- only active users\n  AND age > 18;",
        output:
          "SELECT name, email FROM users WHERE active = true AND age > 18;",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
