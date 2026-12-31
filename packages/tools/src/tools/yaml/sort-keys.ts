import { z } from "zod";
import yaml from "js-yaml";
import { loadYaml } from "./parse-values";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import { YAML_PARSE_ERROR } from "../../core/error-codes";

const inputSchema = z.object({
  input: z.string().describe("YAML string to sort"),
});

const outputSchema = z.object({
  output: z.string().describe("YAML string with sorted keys"),
});

const optionsSchema = z.object({
  order: z
    .enum(["asc", "desc"])
    .default("asc")
    .describe("Sort order: ascending or descending"),
  deep: z
    .boolean()
    .default(true)
    .describe("Sort keys recursively in nested objects"),
  indent: z
    .number()
    .int()
    .min(1)
    .max(8)
    .default(2)
    .describe("Indentation spaces"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

/**
 * Sorts object keys in YAML.
 */
function execute(input: Input, options?: Options): Output {
  const order = options?.order ?? "asc";
  const deep = options?.deep ?? true;
  const indent = options?.indent ?? 2;

  const parsed = loadYaml(input.input);
  try {
    const compare = (a: string, b: string): number =>
      order === "desc" ? b.localeCompare(a) : a.localeCompare(b);
    // An ordinary object always enumerates integer-shaped names numerically.
    // For shallow sorting, override enumeration on the root alone. For deep
    // sorting let the serializer order each list of keys as it emits it.
    const sorted =
      !deep &&
      parsed !== null &&
      typeof parsed === "object" &&
      !Array.isArray(parsed) &&
      !(parsed instanceof Date) &&
      !(parsed instanceof Uint8Array)
        ? new Proxy(parsed, {
            ownKeys: (target) => Object.keys(target).sort(compare),
          })
        : parsed;
    const output = yaml.dump(sorted, {
      sortKeys: deep ? compare : false,
      indent,
      noRefs: true,
    });

    return { output };
  } catch (err) {
    throw createToolError({
      code: YAML_PARSE_ERROR,
      message: `Invalid YAML: ${err instanceof Error ? err.message : "Parse error"}`,
    });
  }
}

/**
 * YAML Sort Keys tool.
 * Sorts object keys alphabetically in YAML.
 */
export const yamlSortKeys = defineTool({
  meta: {
    id: "yaml/sort-keys",
    name: "YAML Sort Keys",
    description:
      "Free online YAML key sorter — sort object keys alphabetically in YAML documents instantly in your browser. No data is stored. Supports ascending/descending order, deep recursive sorting, and configurable indentation.",
    category: "yaml",
    tier: ToolTier.CLIENT,
    keywords: [
      "yaml",
      "sort",
      "keys",
      "alphabetical",
      "order",
      "normalize",
      "deterministic",
      "config",
    ],
    examples: [
      {
        title: "Alphabetize nested config keys",
        description:
          "Sort all keys recursively in a multi-section config for consistent ordering",
        input:
          "server:\n  port: 3000\n  host: localhost\ndatabase:\n  port: 5432\n  host: db.example.com\n  name: myapp\napp:\n  name: MyApp\n  version: 1.0.0",
        output:
          "app:\n  name: MyApp\n  version: 1.0.0\ndatabase:\n  host: db.example.com\n  name: myapp\n  port: 5432\nserver:\n  host: localhost\n  port: 3000\n",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
