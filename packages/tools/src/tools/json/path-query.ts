import { parseTree, type Node } from "jsonc-parser";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import {
  JSON_PARSE_ERROR,
  JSON_INVALID_PATH,
  JSON_PATH_NOT_FOUND,
} from "../../core/error-codes";

const inputSchema = z.object({
  input: z.string().describe("JSON string to query"),
});

const optionsSchema = z.object({
  query: z
    .string()
    .default("$")
    .describe("JSON path query (e.g., 'user.name' or 'items[0].id')"),
});

const outputSchema = z.object({
  output: z.string().describe("Selected JSON exactly as written"),
  pointer: z.string().describe("JSON Pointer identifying the selected value"),
  found: z.boolean().describe("Whether the path was found"),
  type: z.string().describe("Type of the result value"),
});

type Input = z.infer<typeof inputSchema>;
type Options = z.infer<typeof optionsSchema>;
type Output = z.infer<typeof outputSchema>;

// Read a single location. Each token must start where the previous one ended.
function parsePath(query: string): (string | number)[] {
  const path = query.trim();
  let offset = path.startsWith("$") ? 1 : 0;
  const segments: (string | number)[] = [];
  const name = /[^.[\]*?@,:'"()\r\n]+/uy;
  const bracket =
    /\[\s*(?:(\d+)|("(?:[^"\\]|\\.)*")|('(?:[^'\\]|\\.)*'))\s*\]/y;
  function invalid(): never {
    throw createToolError({
      code: JSON_INVALID_PATH,
      message: `Invalid query at character ${offset + 1}. Use a member name, [0], or a quoted bracket key.`,
    });
  }

  if (!path) invalid();
  while (offset < path.length) {
    if (path[offset] === "[") {
      bracket.lastIndex = offset;
      const match = bracket.exec(path);
      if (!match) invalid();
      if (match[1] !== undefined) {
        const index = Number(match[1]);
        if (!Number.isSafeInteger(index)) invalid();
        segments.push(index);
      } else {
        // Decode JSON escapes for both quoting styles. Convert a single-quoted
        // key to a JSON string without reinterpreting existing escape pairs.
        const key =
          match[2] ??
          '"' +
            match[3]!.slice(1, -1).replace(/\\.|"/g, (token) => {
              if (token === "\\'") return "'";
              if (token === '"') return '\\"';
              return token;
            }) +
            '"';
        try {
          segments.push(JSON.parse(key) as string);
        } catch {
          invalid();
        }
      }
      offset = bracket.lastIndex;
    } else {
      if (path[offset] === ".") offset++;
      else if (offset !== 0) invalid();
      name.lastIndex = offset;
      const match = name.exec(path);
      if (!match) invalid();
      segments.push(match[0]);
      offset = name.lastIndex;
    }
  }
  return segments;
}

function select(node: Node, segment: string | number, path: string): Node {
  if (node.type === "object" && typeof segment === "string") {
    let selected: Node | undefined;
    for (const member of node.children ?? []) {
      if (member.children?.[0]?.value !== segment) continue;
      if (selected) {
        throw createToolError({
          code: JSON_INVALID_PATH,
          message: `Ambiguous query: member ${JSON.stringify(segment)} occurs more than once at this location.`,
        });
      }
      selected = member.children?.[1];
    }
    if (selected) return selected;
  }
  if (node.type === "array" && /^(?:0|[1-9]\d*)$/.test(String(segment))) {
    const selected = node.children?.[Number(segment)];
    if (selected) return selected;
  }
  throw createToolError({
    code: JSON_PATH_NOT_FOUND,
    message: `Path not found: ${path}`,
  });
}

function execute(input: Input, options?: Options): Output {
  const source = input.input;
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
  const query = options?.query ?? "$";
  const segments = parsePath(query);
  let node = root;
  for (const segment of segments) node = select(node, segment, query);
  const pointer = segments
    .map((s) => "/" + String(s).replace(/~/g, "~0").replace(/\//g, "~1"))
    .join("");
  return {
    output: source.slice(node.offset, node.offset + node.length),
    pointer,
    found: true,
    type: node.type,
  };
}

/**
 * JSON Path Query tool.
 * Extracts values from JSON using path notation.
 */
export const jsonPathQuery = defineTool({
  meta: {
    id: "json/path-query",
    name: "JSON Path Query",
    description:
      "Free online JSON path query tool — extract values from JSON using dot notation and bracket syntax instantly in your browser. No data is stored. Supports nested objects, arrays, and string keys.",
    category: "json",
    subgroup: "Core",
    tier: ToolTier.CLIENT,
    keywords: ["json", "path", "query", "extract", "jq", "jsonpath"],
    ui: {
      inputLanguage: "json",
      outputLanguage: "json",
      downloadFormat: "json",
    },
    examples: [
      {
        title: "Nested Property",
        description: "Extract a nested value using dot notation",
        input:
          '{"user":{"name":"Alice","address":{"city":"Portland","zip":"97201"}}}',
        options: { query: "user.address.city" },
        output: '"Portland"',
      },
      {
        title: "Array Element",
        description: "Access an array element by index",
        input: '{"items":[{"id":1,"name":"Widget"},{"id":2,"name":"Gadget"}]}',
        options: { query: "items[1]" },
        output: '{"id":2,"name":"Gadget"}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
