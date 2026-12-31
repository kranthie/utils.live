import {
  attributes,
  isPaint,
  mapAttributes,
  svgSource,
  svgTokens,
} from "./svg-source";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("SVG source code to optimize"),
});

const optionsSchema = z.object({
  removeComments: z.boolean().default(true).describe("Remove XML comments"),
  removeMetadata: z
    .boolean()
    .default(true)
    .describe("Remove metadata and unreferenced titles or descriptions"),
  removeEmptyAttrs: z
    .boolean()
    .default(true)
    .describe("Remove empty attributes"),
  removeHiddenElements: z
    .boolean()
    .default(true)
    .describe("Remove hidden single shapes without IDs, classes or styles"),
  collapseWhitespace: z.boolean().default(true).describe("Collapse whitespace"),
  shortenColors: z
    .boolean()
    .default(true)
    .describe("Shorten hex colors (e.g., #ffffff -> #fff)"),
  removeXmlDecl: z.boolean().default(true).describe("Remove XML declaration"),
});

const outputSchema = z.object({
  output: z.string().describe("Optimized SVG source"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

function execute(input: Input, options?: Options): Output {
  const { svg } = svgSource(input.input);
  let output = "";
  let skippedDepth = -1;

  for (const { kind, depth, name, raw, preserve } of svgTokens(svg)) {
    if (skippedDepth >= 0) {
      if (kind === "end" && depth === skippedDepth) skippedDepth = -1;
      continue;
    }
    if (preserve) {
      output += raw;
      continue;
    }
    if (kind === "comment" && options?.removeComments !== false) continue;
    if (
      kind === "other" &&
      /^<\?xml\s/.test(raw) &&
      options?.removeXmlDecl !== false
    )
      continue;
    if (kind === "text" && !raw.trim() && options?.collapseWhitespace !== false)
      continue;
    if (kind !== "start" && kind !== "empty") {
      output += raw;
      continue;
    }
    const attrs = attributes(raw);
    // An ID can be referenced by accessibility labels, use elements or CSS.
    // Never consume through a following sibling when dropping an empty tag.
    if (
      !attrs.has("id") &&
      options?.removeMetadata !== false &&
      /^(metadata|title|desc)$/.test(name)
    ) {
      if (kind === "start") skippedDepth = depth;
      continue;
    }
    if (
      kind === "empty" &&
      options?.removeHiddenElements !== false &&
      /^(path|line|polyline|polygon|rect|circle|ellipse|image|use)$/.test(
        name
      ) &&
      !attrs.has("id") &&
      !attrs.has("style") &&
      !attrs.has("class") &&
      (attrs.get("display") === "none" || attrs.get("visibility") === "hidden")
    )
      continue;

    const tag = mapAttributes(raw, (key, value) => {
      if (!value && options?.removeEmptyAttrs !== false) return null;
      if (options?.shortenColors !== false && isPaint(key)) {
        return value.replace(
          /^#([\da-f])\1([\da-f])\2([\da-f])\3$/i,
          "#$1$2$3"
        );
      }
      return value;
    });
    output +=
      options?.collapseWhitespace === false
        ? tag
        : tag.replace(/\s+(\/?>)$/, "$1");
  }
  return { output: output.trim() };
}

export const svgOptimizer = defineTool({
  meta: {
    id: "svg/svg-optimizer",
    name: "SVG Optimizer",
    description:
      "Free online SVG optimizer — reduce SVG file size by removing comments, metadata, whitespace, and shortening colors instantly in your browser. No data is stored. Configurable options for each optimization pass.",
    category: "svg",
    subgroup: "SVG Operations",
    tier: ToolTier.CLIENT,
    keywords: [
      "svg",
      "optimize",
      "minify",
      "clean",
      "reduce",
      "svgo",
      "compress",
      "file-size",
      "performance",
    ],
    examples: [
      {
        title: "Strip XML declaration, comments, and shorten colors",
        description: "Remove comments, whitespace, and shorten colors in SVG",
        input:
          '<?xml version="1.0"?>\n<!-- A red circle -->\n<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">\n  <circle cx="50" cy="50" r="40" fill="#ff0000"/>\n</svg>',
        output:
          '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100"><circle cx="50" cy="50" r="40" fill="#f00"/></svg>',
      },
    ],
    ui: {
      inputLanguage: "xml",
      outputLanguage: "xml",
    },
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
