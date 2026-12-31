import { z } from "zod";
import { isMap, parseDocument, type ScalarTag, type Tags } from "yaml";
import { splitFrontmatter } from "./document-lines";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";
import { createToolError } from "../../core/errors";
import { MARKDOWN_INVALID_FRONTMATTER } from "../../core/error-codes";

const inputSchema = z.object({
  input: z.string().describe("Markdown string with optional YAML frontmatter"),
});

const optionsSchema = z.object({
  updates: z
    .record(z.string(), z.unknown())
    .optional()
    .describe("Object of fields to add/update in frontmatter"),
  remove: z
    .array(z.string())
    .optional()
    .describe("Array of field names to remove from frontmatter"),
});

const outputSchema = z.object({
  output: z.string().describe("Modified markdown with updated frontmatter"),
  frontmatter: z
    .record(z.string(), z.unknown())
    .describe("Parsed frontmatter object"),
  hasFrontmatter: z.boolean().describe("Whether the document has frontmatter"),
  content: z.string().describe("Markdown content without frontmatter"),
});

type Input = z.infer<typeof inputSchema>;
type Options = z.infer<typeof optionsSchema>;
type Output = z.infer<typeof outputSchema>;

/** Reuse unchanged numeric spellings when adding or removing another key.
 * The YAML serializer otherwise rewrites 0012 as 12 and 1.00e3 as 1000. */
function retainNumberSources(tags: Tags): Tags {
  return tags.map((tag) => {
    if (
      typeof tag === "string" ||
      !tag.stringify ||
      !/:(?:int|float)$/.test(tag.tag)
    )
      return tag;
    const stringify = tag.stringify;
    const numeric: ScalarTag = {
      ...tag,
      stringify(node, ...args) {
        const { value, source } = node;
        if (
          source &&
          tag.test?.test(source) &&
          (typeof value === "bigint"
            ? BigInt(source) === value
            : Object.is(Number(source), value))
        )
          return source;
        return stringify(node, ...args);
      },
    };
    return numeric;
  });
}

function reportValue(value: unknown): unknown {
  if (typeof value !== "bigint") return value;
  return Number.isSafeInteger(Number(value)) ? Number(value) : value.toString();
}

function execute(input: Input, options?: Options): Output {
  const source = input.input;
  const block = splitFrontmatter(source);
  const content = block?.content ?? source;

  try {
    // The document API retains comments and scalar styles. YAML 1.2 core
    // also keeps a date-only field as written instead of making a JS Date.
    const document = parseDocument(block?.yaml ?? "", {
      intAsBigInt: true,
      customTags: retainNumberSources,
    });
    if (document.errors[0]) throw document.errors[0];
    if (document.contents !== null && !isMap(document.contents)) {
      throw new Error("Frontmatter must be a YAML object/dictionary");
    }

    let changed = false;
    const remove = new Set(options?.remove);
    for (const [key, value] of Object.entries(options?.updates ?? {})) {
      if (value === undefined) remove.add(key);
      else if (!remove.has(key)) {
        const previous = document.get(key);
        const unchanged =
          typeof previous === "bigint" && typeof value === "number"
            ? reportValue(previous) === value
            : Object.is(previous, value);
        if (!unchanged) {
          document.set(key, value);
          changed = true;
        }
      }
    }
    for (const key of remove) {
      if (document.delete(key)) changed = true;
    }

    const frontmatter = (document.toJS({
      maxAliasCount: 100,
      reviver: (_key, value: unknown) => reportValue(value),
    }) ?? {}) as Record<string, unknown>;
    let output = source;
    let hasFrontmatter = Boolean(block);
    if (changed) {
      hasFrontmatter = Object.keys(frontmatter).length > 0;
      const bom = source.startsWith("\uFEFF") ? "\uFEFF" : "";
      const eol = source.includes("\r\n") ? "\r\n" : "\n";
      const header = hasFrontmatter
        ? [
            "---",
            document.toString({ lineWidth: 0 }).replace(/\n/g, eol) + "---",
            "",
          ].join(eol)
        : "";
      output = bom + header + (block ? content : source.slice(bom.length));
    }
    return { output, frontmatter, hasFrontmatter, content };
  } catch (error) {
    throw createToolError({
      code: MARKDOWN_INVALID_FRONTMATTER,
      message:
        error instanceof Error ? error.message : "Invalid YAML frontmatter",
    });
  }
}

/**
 * Frontmatter Editor tool.
 * Parses and edits YAML frontmatter in markdown documents.
 */
export const frontmatterEditor = defineTool({
  meta: {
    id: "markdown/frontmatter-editor",
    name: "Frontmatter Editor",
    description:
      "Free online frontmatter editor — parse, add, update, and remove YAML frontmatter fields in Markdown documents instantly in your browser. No data is stored. Reads existing frontmatter, applies field updates, and reconstructs the document.",
    category: "markdown",
    subgroup: "Core",
    tier: ToolTier.CLIENT,
    keywords: [
      "markdown",
      "frontmatter",
      "yaml",
      "metadata",
      "parse",
      "edit",
      "md",
    ],
    examples: [
      {
        title: "Edit frontmatter fields",
        description: "Update YAML frontmatter in a Markdown document",
        input: "---\ntitle: My Post\ndate: 2024-01-01\n---\n\n# Content here",
        options: { updates: { title: "Updated Post" } },
        output:
          "---\ntitle: Updated Post\ndate: 2024-01-01\n---\n\n# Content here",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
