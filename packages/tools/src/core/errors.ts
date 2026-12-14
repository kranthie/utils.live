import { visit } from "jsonc-parser";
import { ToolExecutionError } from "../types/error";

/**
 * Options for creating a tool error.
 */
export interface CreateToolErrorOptions {
  code: string;
  message: string;
  details?: unknown;
  field?: string;
  line?: number;
  column?: number;
}

/**
 * Creates a ToolExecutionError instance (extends Error) with structured error fields.
 *
 * @param options - Error details
 * @returns A ToolExecutionError instance that can be thrown
 *
 * @example
 * throw createToolError({
 *   code: 'PARSE_INVALID_JSON',
 *   message: 'Invalid JSON: Unexpected token',
 *   line: 1,
 *   column: 5
 * });
 */
export function createToolError(
  options: CreateToolErrorOptions
): ToolExecutionError {
  return new ToolExecutionError(options);
}

/** Convert UTF-16 offsets to one-based editor coordinates, counting CRLF once. */
export function sourcePosition(
  source: string,
  offset: number
): { line: number; column: number } {
  let line = 1;
  let start = 0;
  for (let i = 0; i < offset; i++) {
    if (source[i] === "\r") {
      if (source[i + 1] === "\n" && i + 1 < offset) i++;
    } else if (source[i] !== "\n") continue;
    line++;
    start = i + 1;
  }
  return { line, column: offset - start + 1 };
}

export function extractJsonErrorPosition(
  errorMessage: string,
  source?: string
): { line: number; column: number } | undefined {
  const coordinates = /line (\d+) column (\d+)\)?(?: of the JSON data)?$/i.exec(
    errorMessage
  );
  if (coordinates)
    return { line: Number(coordinates[1]), column: Number(coordinates[2]) };

  const offset = /at position (\d+)$/i.exec(errorMessage);
  if (offset) {
    const index = Number(offset[1]);
    if (source === undefined) return { line: 1, column: index + 1 };
    if (index <= source.length) return sourcePosition(source, index);
  }
  if (source === undefined) return;

  // Some engines omit offsets entirely. Use the first strict JSON syntax
  // diagnostic without matching token text (which may appear several times).
  let position: { line: number; column: number } | undefined;
  const found = new Error("Located JSON error");
  try {
    visit(
      source,
      {
        onError(_error, _offset, _length, line, character) {
          position = { line: line + 1, column: character + 1 };
          throw found;
        },
      },
      { disallowComments: true, allowTrailingComma: false }
    );
  } catch (err) {
    if (err !== found) return;
  }
  return position;
}
