import { z } from "zod";
import Hjson from "hjson";
import { formatJsonSource } from "../json/format-source";
import { sameDecimal } from "../json/decimal";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import { HJSON_PARSE_ERROR } from "../../core/error-codes";

const inputSchema = z.object({
  input: z.string().describe("HJSON (Human JSON) string to convert"),
});

const outputSchema = z.object({
  output: z.string().describe("Standard JSON string"),
});

const optionsSchema = z.object({
  indent: z
    .number()
    .int()
    .min(0)
    .max(8)
    .default(2)
    .describe("JSON indentation spaces"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

/** The HJSON reader exposes key order when comments are retained, but
 * already converts numbers to JS values. A second parse with only risky
 * decimal candidates changed distinguishes numbers from comments, quoted
 * text and unquoted strings. Never serialize the second parse. */
function readHjson(source: string): unknown {
  const data: unknown = Hjson.parse(source, { keepWsc: true });
  const probeSource = source.replace(
    /(?<![\w.+-])-?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?(?=[ \t]*(?:[,\]}#\r\n]|\/[*/]|$))/g,
    (token) => {
      const value = Number(token);
      if (!Number.isFinite(value) || sameDecimal(token, String(value)))
        return token;
      return value === 0 ? "1" : "0";
    }
  );
  const probe: unknown =
    probeSource === source ? data : Hjson.parse(probeSource);
  function check(value: unknown, other: unknown): void {
    if (typeof value === "number" && value !== other)
      throw new Error(
        "Quote the precise decimal or large integer to preserve its digits."
      );
    if (value === null || typeof value !== "object") return;
    if (!Array.isArray(value)) {
      // keepWsc stores the original occurrence of each key, including
      // duplicates, in non-enumerable metadata on each object.
      const order = (value as { __COMMENTS__?: { o?: unknown } }).__COMMENTS__
        ?.o;
      if (!Array.isArray(order) || order.length !== Object.keys(value).length)
        throw new Error(
          "A duplicate or reserved field name would be lost. Rename it before converting."
        );
    }
    for (const [key, child] of Object.entries(value)) {
      check(
        child,
        other && typeof other === "object"
          ? (other as Record<string, unknown>)[key]
          : undefined
      );
    }
  }
  check(data, probe);
  return data;
}

/**
 * Converts HJSON (Human JSON) to standard JSON using the hjson library.
 * Handles:
 * - // and /* comments
 * - # comments
 * - Trailing commas
 * - Unquoted keys
 * - Multi-line strings (''')
 * - Unquoted string values
 */
function execute(input: Input, options?: Options): Output {
  const indent = options?.indent ?? 2;

  try {
    // Strict JSON is already a valid subset. Keep its exact number tokens,
    // duplicate keys and string escapes without passing through JS objects.
    try {
      return { output: formatJsonSource(input.input, indent) };
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
    const parsed = readHjson(input.input);
    const output = JSON.stringify(parsed, null, indent);

    return { output };
  } catch (err) {
    throw createToolError({
      code: HJSON_PARSE_ERROR,
      message: `Invalid HJSON: ${err instanceof Error ? err.message : "Parse error"}`,
    });
  }
}

/**
 * HJSON to JSON tool.
 * Converts HJSON (Human JSON) to standard JSON format.
 */
export const hjsonToJson = defineTool({
  meta: {
    id: "data/hjson-to-json",
    name: "HJSON to JSON",
    description:
      "Free online HJSON to JSON converter — convert Human JSON to standard JSON instantly in your browser. No data is stored. Strips comments (// /* #), handles trailing commas, unquoted keys, and multi-line strings.",
    category: "data",
    tier: ToolTier.CLIENT,
    keywords: [
      "hjson",
      "json",
      "convert",
      "human",
      "comments",
      "transform",
      "trailing-commas",
      "unquoted-keys",
      "config",
    ],
    examples: [
      {
        title: "Database config with comments and unquoted keys",
        description:
          "Convert HJSON with comments and unquoted keys to standard JSON",
        input:
          '{\n  // Database config\n  host: localhost\n  port: 5432\n  name: "mydb"\n}',
        output:
          '{\n  "host": "localhost",\n  "port": 5432,\n  "name": "mydb"\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
