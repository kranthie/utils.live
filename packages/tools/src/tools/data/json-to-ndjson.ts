import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import { INPUT_INVALID_TYPE } from "../../core/error-codes";
import { parseSourceTree } from "../json/parse-source-tree";
import { formatJsonSource } from "../json/format-source";

const inputSchema = z.object({
  input: z.string().describe("JSON array string to convert to NDJSON"),
});

const outputSchema = z.object({
  output: z.string().describe("NDJSON string (one JSON object per line)"),
  lineCount: z.number().describe("Number of lines generated"),
});

const optionsSchema = z.object({
  compact: z
    .boolean()
    .default(true)
    .describe("Minify each line (no extra whitespace)"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

/**
 * Converts a JSON array to NDJSON (Newline Delimited JSON) format.
 */
function execute(input: Input, options?: Options): Output {
  const compact = options?.compact ?? true;

  const parsed = parseSourceTree(input.input, 200_000);
  if (parsed.type !== "array") {
    throw createToolError({
      code: INPUT_INVALID_TYPE,
      message: "Input must be a JSON array",
    });
  }

  const lines = (parsed.children ?? []).map((item) => {
    // Slice before formatting. Parsing and serializing a record would round
    // long IDs, normalize escapes and merge repeated members.
    const raw = formatJsonSource(
      input.input.slice(item.offset, item.offset + item.length),
      0
    );
    if (compact) return raw;
    return raw.replace(/"(?:[^"\\]|\\.)*"|[,:]/g, (token) =>
      token.length === 1 ? token + " " : token
    );
  });

  const output = lines.join("\n");

  return {
    output,
    lineCount: lines.length,
  };
}

/**
 * JSON to NDJSON tool.
 * Converts a JSON array to NDJSON (Newline Delimited JSON) format.
 */
export const jsonToNdjson = defineTool({
  meta: {
    id: "data/json-to-ndjson",
    name: "JSON to NDJSON",
    description:
      "Free online JSON to NDJSON converter — convert JSON arrays to newline-delimited JSON (JSONL) format instantly in your browser. No data is stored. Outputs one JSON object per line for streaming, logging, and big data pipelines.",
    category: "data",
    tier: ToolTier.CLIENT,
    keywords: [
      "json",
      "ndjson",
      "jsonl",
      "convert",
      "newline",
      "delimited",
      "stream",
      "log",
      "bigquery",
    ],
    examples: [
      {
        title: "User records array to NDJSON lines",
        description:
          "Convert a JSON array of objects to newline-delimited JSON",
        input: '[{"id":1,"name":"Alice"},{"id":2,"name":"Bob"}]',
        output: '{"id":1,"name":"Alice"}\n{"id":2,"name":"Bob"}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
