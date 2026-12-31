import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import {
  JSON_PARSE_ERROR,
  JSON_INVALID_PATH,
  LIMIT_SIZE,
} from "../../core/error-codes";
import { parseFlatPath, delimiterSchema } from "./flat-paths";
import { formatJsonSource } from "./format-source";
import { parseSourceTree } from "./parse-source-tree";

const inputSchema = z.object({
  input: z.string().describe("Flattened JSON string to unflatten"),
});

const outputSchema = z.object({
  output: z.string().describe("Unflattened nested JSON string"),
});

const optionsSchema = z.object({
  delimiter: delimiterSchema,
  indent: z
    .number()
    .int()
    .min(0)
    .max(8)
    .default(2)
    .describe("Indentation spaces"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

interface Branch {
  array: boolean;
  children: Map<string | number, Branch | string>;
}

function execute({ input }: Input, options?: Options): Output {
  const delimiter = delimiterSchema.parse(options?.delimiter);
  const source = parseSourceTree(input, 100_000);
  if (source.type !== "object") {
    throw createToolError({
      code: JSON_PARSE_ERROR,
      message: "Input must be a flat JSON object",
    });
  }

  // Branches are Maps and leaves are validated source tokens. Literal keys
  // such as constructor and __proto__ never refer to inherited properties.
  let root: Branch | string | undefined;
  for (const member of source.children ?? []) {
    const [name, value] = member.children!;
    const path = name!.value as string;
    const keys = parseFlatPath(path, delimiter);
    const raw = input.slice(value!.offset, value!.offset + value!.length);
    function conflict(): never {
      throw createToolError({
        code: JSON_INVALID_PATH,
        message: `Conflicting path ${JSON.stringify(path)}. Give each value a unique path and keep array indexes separate from object keys.`,
      });
    }
    // A lone empty path is how Flatten represents the root value.
    if (!keys.length) {
      if (root !== undefined) conflict();
      root = raw;
      continue;
    }
    root ??= { array: typeof keys[0] === "number", children: new Map() };
    if (typeof root === "string") conflict();
    let branch: Branch = root;
    for (const [index, key] of keys.entries()) {
      if (branch.array !== (typeof key === "number")) conflict();
      const existing = branch.children.get(key);
      const next = keys[index + 1];
      if (next === undefined) {
        if (existing !== undefined) conflict();
        branch.children.set(key, raw);
      } else {
        if (typeof existing === "string") conflict();
        const child: Branch = existing ?? {
          array: typeof next === "number",
          children: new Map(),
        };
        branch.children.set(key, child);
        branch = child;
      }
    }
  }

  let slots = 0;
  function render(node: Branch | string): string {
    if (typeof node === "string") return node;
    if (node.array) {
      let length = 0;
      for (const key of node.children.keys())
        length = Math.max(length, Number(key) + 1);
      slots += length;
      if (slots > 100_000) {
        throw createToolError({
          code: LIMIT_SIZE,
          message:
            "These indexes require over 100,000 array slots. Check for a large or missing index.",
        });
      }
      const items = Array.from({ length }, (_, i) =>
        render(node.children.get(i) ?? "null")
      );
      return "[" + items.join(",") + "]";
    }
    const entries = [...node.children].map(
      ([name, child]) => JSON.stringify(name) + ":" + render(child)
    );
    return "{" + entries.join(",") + "}";
  }
  return {
    output: formatJsonSource(render(root ?? "{}"), options?.indent ?? 2),
  };
}

/**
 * JSON Unflatten tool.
 * Converts a flat JSON object into nested structure.
 */
export const jsonUnflatten = defineTool({
  meta: {
    id: "json/unflatten",
    name: "JSON Unflatten",
    description:
      "Free online JSON unflatten tool — reconstruct nested objects from flat dot-notation keys instantly in your browser. No data is stored. Supports custom delimiters and array index notation.",
    category: "json",
    subgroup: "Core",
    tier: ToolTier.CLIENT,
    keywords: ["json", "unflatten", "nested", "normalize", "reconstruct"],
    examples: [
      {
        title: "Dot Notation to Nested",
        description: "Reconstruct nested objects from dot-notation keys",
        input:
          '{"user.name": "Alice", "user.address.city": "Portland", "active": true}',
        output:
          '{\n  "user": {\n    "name": "Alice",\n    "address": {\n      "city": "Portland"\n    }\n  },\n  "active": true\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
