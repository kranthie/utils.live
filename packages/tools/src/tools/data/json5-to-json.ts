import { ToolExecutionError } from "../../types/error";
import { z } from "zod";
import JSON5 from "json5";
import { tokenizer } from "acorn";
import { formatJsonSource } from "../json/format-source";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import { JSON5_PARSE_ERROR } from "../../core/error-codes";

const inputSchema = z.object({
  input: z.string().describe("JSON5 string to convert"),
});

const outputSchema = z.object({
  output: z.string().describe("Standard JSON string"),
});

const optionsSchema = z.object({
  nonFinite: z
    .enum(["null", "string", "reject"])
    .default("null")
    .describe("Handle Infinity, -Infinity and NaN as null, text, or an error"),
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

/**
 * Converts JSON5 to standard JSON using the json5 library.
 * Handles:
 * - // and /* comments
 * - Trailing commas
 * - Unquoted keys
 * - Single-quoted strings
 * - Hexadecimal numbers
 * - Leading/trailing decimal points
 * - Positive signs on numbers
 * - Infinity, -Infinity, NaN (converted to null by default)
 */
function execute(input: Input, options?: Options): Output {
  const indent = options?.indent ?? 2;

  try {
    // Validate the full JSON5 grammar. Re-serializing its JS object would
    // discard repeated keys and round numeric IDs before conversion.
    JSON5.parse(input.input);
    const lexer = tokenizer(input.input, { ecmaVersion: "latest" });
    const parts: string[] = [];
    let token = lexer.getToken();
    let sign = "";
    while (token.type.label !== "eof") {
      const next = lexer.getToken();
      const raw = input.input.slice(token.start, token.end);
      if (next.type.label === ":" || token.type.label === "string") {
        // Quoted values and identifier keys may include escapes.
        const value: unknown = "value" in token ? token.value : undefined;
        if (typeof value !== "string")
          throw new Error("Expected a property name or a quoted string.");
        parts.push(JSON.stringify(value));
      } else if (raw === "+" || raw === "-") {
        sign = raw === "-" ? "-" : "";
      } else if (token.type.label === "num") {
        // Match JSON's leading and trailing digit rules. A hexadecimal
        // literal must be converted before writing a JSON number.
        const digits = /^0x/i.test(raw)
          ? BigInt(raw).toString()
          : raw.replace(/^\./, "0.").replace(/\.(?=[eE]|$)/, ".0");
        parts.push(sign + digits);
        sign = "";
      } else if (raw === "Infinity" || raw === "NaN") {
        const special = raw === "NaN" ? raw : sign + raw;
        if (options?.nonFinite === "reject")
          throw createToolError({
            code: JSON5_PARSE_ERROR,
            message:
              "JSON cannot represent " +
              special +
              ". Choose String to retain its spelling.",
          });
        parts.push(
          options?.nonFinite === "string" ? JSON.stringify(special) : "null"
        );
        sign = "";
      } else if (
        raw !== "," ||
        (next.type.label !== "}" && next.type.label !== "]")
      ) {
        parts.push(raw);
      }
      token = next;
    }
    return { output: formatJsonSource(parts.join(""), indent) };
  } catch (err) {
    if (err instanceof ToolExecutionError) throw err;
    throw createToolError({
      code: JSON5_PARSE_ERROR,
      message: `Invalid JSON5: ${err instanceof Error ? err.message : "Parse error"}`,
    });
  }
}

/**
 * JSON5 to JSON tool.
 * Converts JSON5 to standard JSON format.
 */
export const json5ToJson = defineTool({
  meta: {
    id: "data/json5-to-json",
    name: "JSON5 to JSON",
    description:
      "Free online JSON5 to JSON converter — convert JSON5 to standard JSON instantly in your browser. No data is stored. Strips comments (// /*), handles trailing commas, unquoted keys, single-quoted strings, and hex numbers.",
    category: "data",
    tier: ToolTier.CLIENT,
    keywords: [
      "json5",
      "json",
      "convert",
      "comments",
      "transform",
      "relaxed",
      "trailing-commas",
      "config",
    ],
    examples: [
      {
        title: "API config with comments and trailing commas",
        description:
          "Convert JSON5 with trailing commas and comments to standard JSON",
        input:
          '{\n  // API settings\n  url: "https://api.example.com",\n  timeout: 5000,\n  retries: 3,\n}',
        output:
          '{\n  "url": "https://api.example.com",\n  "timeout": 5000,\n  "retries": 3\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
