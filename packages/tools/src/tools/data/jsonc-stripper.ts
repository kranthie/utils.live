import { z } from "zod";
import { visit, printParseErrorCode } from "jsonc-parser";
import { ToolExecutionError } from "../../types/error";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import { JSONC_PARSE_ERROR } from "../../core/error-codes";

const inputSchema = z.object({
  input: z.string().describe("JSONC (JSON with Comments) string to process"),
});

const outputSchema = z.object({
  output: z.string().describe("Valid JSON string with comments stripped"),
  commentsRemoved: z.number().describe("Number of comments removed"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

/** Remove only parser-identified comments and trailing separators. */
function execute({ input }: Input): Output {
  let commentsRemoved = 0;
  let comma: number | undefined;
  const cuts: { start: number; length: number }[] = [];
  function value(): void {
    comma = undefined;
  }
  function close(): void {
    if (comma !== undefined) cuts.push({ start: comma, length: 1 });
    comma = undefined;
  }

  try {
    visit(
      input,
      {
        onObjectBegin: value,
        onArrayBegin: value,
        onLiteralValue: value,
        onObjectProperty: value,
        onSeparator(token, offset) {
          comma = token === "," ? offset : undefined;
        },
        onObjectEnd: close,
        onArrayEnd: close,
        onComment(start, length) {
          commentsRemoved++;
          cuts.push({ start, length });
        },
        onError(code, _offset, _length, line, column) {
          throw createToolError({
            code: JSONC_PARSE_ERROR,
            message: `Invalid JSONC at line ${line + 1}, column ${column + 1}: ${printParseErrorCode(code)}.`,
            line: line + 1,
            column: column + 1,
          });
        },
      },
      { allowTrailingComma: true }
    );

    let position = 0;
    const parts: string[] = [];
    for (const cut of cuts.sort((a, b) => a.start - b.start)) {
      parts.push(input.slice(position, cut.start));
      position = cut.start + cut.length;
    }
    parts.push(input.slice(position));
    const output = parts.join("");
    JSON.parse(output);
    return { output, commentsRemoved };
  } catch (err) {
    if (err instanceof ToolExecutionError) throw err;
    throw createToolError({
      code: JSONC_PARSE_ERROR,
      message: `Failed to strip JSONC comments: ${err instanceof Error ? err.message : "Unknown error"}`,
    });
  }
}

/**
 * JSONC Stripper tool.
 * Strips comments from JSONC (JSON with Comments) to get valid JSON.
 */
export const jsoncStripper = defineTool({
  meta: {
    id: "data/jsonc-stripper",
    name: "JSONC Stripper",
    description:
      "Free online JSONC comment stripper — remove comments from JSON with Comments (JSONC) to get valid JSON instantly in your browser. No data is stored. Strips single-line (//) and multi-line (/* */) comments, and removes trailing commas.",
    category: "data",
    tier: ToolTier.CLIENT,
    keywords: [
      "jsonc",
      "json",
      "comments",
      "strip",
      "remove",
      "clean",
      "vscode",
      "tsconfig",
    ],
    examples: [
      {
        title: "Server config with inline and block comments",
        description: "Remove comments from a JSONC file to produce valid JSON",
        input:
          '{\n  // Server config\n  "host": "localhost",\n  "port": 3000 /* default port */\n}',
        output: '{\n  \n  "host": "localhost",\n  "port": 3000 \n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
