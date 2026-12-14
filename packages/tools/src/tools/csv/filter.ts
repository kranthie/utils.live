import { z } from "zod";
import Papa from "papaparse";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import { CSV_PARSE_ERROR } from "../../core/error-codes";

const inputSchema = z.object({
  input: z.string().describe("CSV string to filter"),
});

const outputSchema = z.object({
  output: z.string().describe("Filtered CSV string"),
  originalCount: z.number().describe("Original row count"),
  filteredCount: z.number().describe("Rows after filtering"),
});

const optionsSchema = z.object({
  filter: z
    .string()
    .default("")
    .describe(
      "Leave blank to keep all rows, or enter a condition such as age > 30 or city contains York. Headerless column indexes start at zero."
    ),
  header: z.boolean().default(true).describe("First row is header"),
  delimiter: z.string().max(1).default(",").describe("Column delimiter"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

function makeFilter(
  filter: string,
  headers: string[] | undefined
): (row: string[]) => boolean {
  const expression = filter.trim();
  if (!expression) return () => true;
  const match =
    expression.match(/^(.+?)\s*(==|!=|>=|<=|>|<)\s*(.+)$/) ??
    expression.match(/^(.+?)\s+(contains|startsWith|endsWith)\s+(.+)$/i);
  if (!match)
    throw new Error("Invalid filter. Use a condition such as age > 30.");

  const column = match[1]!.trim().replace(/^"(.*)"$/, "$1");
  const operator = match[2]!.toLowerCase();
  const rawValue = match[3]!;
  const index = headers ? headers.indexOf(column) : Number(column);
  if (!Number.isInteger(index) || index < 0)
    throw new Error(`Unknown filter column: ${column}`);
  if (headers && headers.lastIndexOf(column) !== index)
    throw new Error(`Ambiguous filter column: ${column}`);
  const literal = rawValue.trim();
  const quoted =
    literal.length >= 2 &&
    (literal[0] === '"' || literal[0] === "'") &&
    literal.at(-1) === literal[0];
  const value = quoted ? literal.slice(1, -1) : literal;
  return (row) => {
    const cell = row[index];
    if (cell === undefined) return false;

    // Use exact comparisons for integer identifiers beyond the Number range.
    const integers = /^[+-]?\d+$/.test(cell) && /^[+-]?\d+$/.test(value);
    const left = integers ? BigInt(cell) : Number(cell);
    const right = integers ? BigInt(value) : Number(value);
    const numeric =
      !quoted &&
      cell.trim() !== "" &&
      value !== "" &&
      !Number.isNaN(left) &&
      !Number.isNaN(right);
    switch (operator) {
      case "==":
        return numeric ? left === right : cell === value;
      case "!=":
        return numeric ? left !== right : cell !== value;
      case ">":
        return cell.trim() !== "" && left > right;
      case "<":
        return cell.trim() !== "" && left < right;
      case ">=":
        return cell.trim() !== "" && left >= right;
      case "<=":
        return cell.trim() !== "" && left <= right;
      case "contains":
        return cell.toLowerCase().includes(value.toLowerCase());
      case "startswith":
        return cell.toLowerCase().startsWith(value.toLowerCase());
      default:
        return cell.toLowerCase().endsWith(value.toLowerCase());
    }
  };
}

/**
 * Filters CSV rows based on expression.
 */
function execute(input: Input, options?: Options): Output {
  const filter = options?.filter ?? "";
  const header = options?.header ?? true;
  const delimiter = options?.delimiter ?? ",";

  try {
    const parsed = Papa.parse<string[]>(input.input, {
      delimiter,
      skipEmptyLines: true,
    });
    if (parsed.errors.length) throw new Error(parsed.errors[0]!.message);
    const rows = parsed.data;
    const headers = header ? rows.shift() : undefined;
    const originalCount = rows.length;
    const filtered = rows.filter(makeFilter(filter, headers));
    const output = Papa.unparse(headers ? [headers, ...filtered] : filtered, {
      delimiter: parsed.meta.delimiter,
    });

    return {
      output,
      originalCount,
      filteredCount: filtered.length,
    };
  } catch (err) {
    throw createToolError({
      code: CSV_PARSE_ERROR,
      message: `CSV filter: ${err instanceof Error ? err.message : "Parse error"}`,
    });
  }
}

/**
 * CSV Filter tool.
 * Filters CSV rows based on expressions.
 */
export const csvFilter = defineTool({
  meta: {
    id: "csv/filter",
    name: "CSV Filter",
    description:
      "Free online CSV filter — filter rows by column conditions instantly in your browser. No data is stored. Supports comparison operators (==, !=, >, <, >=, <=), string matching (contains, startsWith, endsWith), and custom delimiters.",
    category: "csv",
    tier: ToolTier.CLIENT,
    keywords: [
      "csv",
      "filter",
      "query",
      "where",
      "select",
      "condition",
      "search",
      "rows",
    ],
    ui: { outputRenderer: "code" },
    examples: [
      {
        title: "Filter employees with salary above 80k",
        description:
          "Keep only rows where the salary column is greater than 80000",
        input:
          "name,age,department,salary\nAlice,32,Engineering,95000\nBob,25,Marketing,62000\nCarol,41,Engineering,110000\nDave,28,Sales,58000",
        options: { filter: "salary > 80000" },
        output:
          '{"output":"name,age,department,salary\\r\\nAlice,32,Engineering,95000\\r\\nCarol,41,Engineering,110000","originalCount":4,"filteredCount":2}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
