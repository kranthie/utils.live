import { parseTree, type Node } from "jsonc-parser";
import { JSON_PARSE_ERROR } from "../../core/error-codes";
import { createToolError } from "../../core/errors";

/** Validate strict JSON and retain the source range of each value. */
export function parseSourceTree(source: string): Node {
  let root: Node | undefined;
  try {
    // Validate strict JSON before locating offsets with the tolerant syntax tree.
    JSON.parse(source);
    root = parseTree(source);
  } catch (err) {
    throw createToolError({
      code: JSON_PARSE_ERROR,
      message: `Invalid JSON: ${err instanceof Error ? err.message : "Parse error"}`,
    });
  }
  if (!root)
    throw createToolError({
      code: JSON_PARSE_ERROR,
      message: "Expected a JSON value.",
    });
  return root;
}
