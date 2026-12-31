import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError, extractJsonErrorPosition } from "../../core/errors";
import { formatJsonSource } from "../json/format-source";
import {
  NDJSON_PARSE_ERROR,
  NDJSON_INVALID_LINE,
} from "../../core/error-codes";

const inputSchema = z.object({
  input: z
    .string()
    .describe("NDJSON string to parse (one JSON object per line)"),
});

const outputSchema = z.object({
  output: z.string().describe("JSON array string containing parsed objects"),
  lineCount: z.number().describe("Number of lines successfully parsed"),
  errors: z
    .array(
      z.object({
        line: z.number().describe("Line number (1-indexed)"),
        error: z.string().describe("Error message"),
      })
    )
    .describe(
      "Parse errors for skipped invalid lines (when skipInvalid is true)"
    ),
});

const optionsSchema = z.object({
  indent: z
    .number()
    .int()
    .min(0)
    .max(8)
    .default(2)
    .describe("JSON indentation spaces"),
  skipEmpty: z.boolean().default(true).describe("Skip empty lines"),
  skipInvalid: z
    .boolean()
    .default(false)
    .describe("Skip invalid JSON lines instead of failing"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

/**
 * Parses NDJSON (Newline Delimited JSON) to a JSON array.
 */
function execute(input: Input, options?: Options): Output {
  const indent = options?.indent ?? 2;
  const skipEmpty = options?.skipEmpty ?? true;
  const skipInvalid = options?.skipInvalid ?? false;

  const lines = input.input.split(/\r\n?|\n/);
  // A final newline ends the preceding record. Consecutive separators
  // still leave real empty lines for the strict and skip-invalid options.
  if (lines.length > 1 && lines.at(-1) === "") lines.pop();
  const result: string[] = [];
  const errors: { line: number; error: string }[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    const number = i + 1;

    // Skip empty lines if configured
    if (!line.trim()) {
      if (skipEmpty) {
        continue;
      }
      // Empty lines that shouldn't be skipped are invalid
      if (!skipInvalid) {
        throw createToolError({
          code: NDJSON_INVALID_LINE,
          message: `Empty line at line ${number}`,
          line: number,
          column: 1,
        });
      }
      errors.push({ line: number, error: "Empty line" });
      continue;
    }

    try {
      JSON.parse(line);
      result.push(line);
    } catch (err) {
      if (skipInvalid) {
        errors.push({
          line: i + 1,
          error: err instanceof Error ? err.message : "Parse error",
        });
        continue;
      }
      const message = err instanceof Error ? err.message : "Parse error";
      const position = extractJsonErrorPosition(message, line);
      throw createToolError({
        code: NDJSON_PARSE_ERROR,
        message: `Invalid JSON at line ${number}: ${message}`,
        line: number,
        column: position?.column ?? 1,
      });
    }
  }

  const output = formatJsonSource("[" + result.join(",") + "]", indent);

  return {
    output,
    lineCount: result.length,
    errors,
  };
}

/**
 * NDJSON Parser tool.
 * Parses NDJSON (Newline Delimited JSON) to a JSON array.
 */
export const ndjsonParser = defineTool({
  meta: {
    id: "data/ndjson-parser",
    name: "NDJSON Parser",
    description:
      "Free online NDJSON parser — convert newline-delimited JSON (JSONL) to a JSON array instantly in your browser. No data is stored. Parses each line as a separate JSON value, with options to skip empty or invalid lines.",
    category: "data",
    tier: ToolTier.CLIENT,
    keywords: [
      "ndjson",
      "jsonl",
      "json",
      "parse",
      "newline",
      "delimited",
      "stream",
      "log",
      "bigquery",
    ],
    examples: [
      {
        title: "User records from NDJSON log lines",
        description: "Parse newline-delimited JSON lines into a JSON array",
        input: '{"id":1,"name":"Alice"}\n{"id":2,"name":"Bob"}',
        output:
          '[\n  {\n    "id": 1,\n    "name": "Alice"\n  },\n  {\n    "id": 2,\n    "name": "Bob"\n  }\n]',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
