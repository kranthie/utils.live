import { parseTree, visit, type Node } from "jsonc-parser";
import { JSON_PARSE_ERROR, LIMIT_SIZE } from "../../core/error-codes";
import { createToolError } from "../../core/errors";

// Count values without allocating an object for each token. Deep or dense
// documents can otherwise exhaust the browser before a tree can be shown.
function checkTreeSize(source: string, maxNodes: number): void {
  let count = 0;
  let depth = 0;
  function value(): void {
    if (++count > maxNodes) {
      throw createToolError({
        code: LIMIT_SIZE,
        message: `This tree exceeds ${maxNodes} values. Select a smaller JSON subtree to explore.`,
      });
    }
  }
  function open(): void {
    if (++depth > 256) {
      throw createToolError({
        code: LIMIT_SIZE,
        message:
          "This tree exceeds 256 nested levels. Select a shallower JSON subtree to explore.",
      });
    }
    value();
  }
  function close(): void {
    depth--;
  }
  visit(source, {
    onObjectBegin: open,
    onArrayBegin: open,
    onObjectEnd: close,
    onArrayEnd: close,
    onLiteralValue: value,
  });
}

/** Validate strict JSON and retain the source range of each value. */
export function parseSourceTree(source: string, maxNodes?: number): Node {
  if (maxNodes !== undefined) checkTreeSize(source, maxNodes);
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
