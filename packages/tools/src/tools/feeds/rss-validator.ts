import {
  attribute,
  elements,
  feedRoot,
  FeedSyntaxError,
  textAt,
  type Element,
} from "./feed-xml";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("RSS feed XML to validate"),
});

const outputSchema = z.object({
  valid: z.boolean().describe("Whether the RSS feed is valid"),
  version: z.string().optional().describe("Detected RSS version"),
  errors: z.array(z.string()).describe("Validation errors"),
  line: z.number().optional(),
  column: z.number().optional(),
  warnings: z.array(z.string()).describe("Validation warnings"),
  stats: z.object({
    itemCount: z.number(),
    hasEnclosures: z.boolean(),
    hasCategories: z.boolean(),
  }),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function execute(input: Input): Output {
  if (!input.input.trim()) {
    throw new Error("Input cannot be empty");
  }

  const xml = input.input.trim();
  const errors: string[] = [];
  const warnings: string[] = [];

  // Check XML declaration
  if (!xml.startsWith("<?xml")) {
    warnings.push('Missing XML declaration (<?xml version="1.0"?>)');
  }

  let root: Element;
  try {
    root = feedRoot(xml);
    if (!Object.hasOwn(root, "rss"))
      throw new Error("Missing <rss> root element");
  } catch (error) {
    return {
      valid: false,
      ...(error instanceof FeedSyntaxError
        ? { line: error.line, column: error.column }
        : {}),
      errors: [error instanceof Error ? error.message : "Invalid RSS XML"],
      warnings,
      stats: { itemCount: 0, hasEnclosures: false, hasCategories: false },
    };
  }

  const version = attribute(root, "version").trim() || undefined;
  if (!version) errors.push("Missing version attribute on <rss> element");
  else if (!["2.0", "0.91", "0.92", "1.0"].includes(version))
    warnings.push("Unusual RSS version: " + version);

  const channels = elements(root, "channel");
  const channel = channels[0];
  if (!channel) errors.push("Missing required <channel> element");
  else {
    if (channels.length !== 1)
      errors.push("Expected a single <channel> in <rss>");
    for (const tag of ["title", "link", "description"]) {
      if (!textAt(channel, tag))
        errors.push("Missing required <" + tag + "> in <channel>");
    }
    if (!textAt(channel, "language"))
      warnings.push("Missing recommended <language> in <channel>");
    if (!textAt(channel, "lastBuildDate") && !textAt(channel, "pubDate"))
      warnings.push("Missing recommended date element in <channel>");
  }
  const items = elements(channel, "item");
  const itemCount = items.length;
  if (!itemCount) warnings.push("No <item> elements found");
  items.forEach((item, index) => {
    if (!textAt(item, "title") && !textAt(item, "description"))
      errors.push(
        "Item " + (index + 1) + " must have at least a title or description"
      );
  });
  const hasEnclosures = items.some(
    (item) => elements(item, "enclosure").length > 0
  );
  const hasCategories = [channel, ...items].some(
    (node) => elements(node, "category").length > 0
  );

  return {
    valid: errors.length === 0,
    version,
    errors,
    warnings,
    stats: {
      itemCount,
      hasEnclosures,
      hasCategories,
    },
  };
}

export const rssValidator = defineTool({
  meta: {
    id: "feeds/rss-validator",
    name: "RSS Validator",
    description:
      "Free online RSS feed validator — check RSS XML structure, required elements, and best practices instantly in your browser. No data is stored. Reports errors (missing channel, title, link) and warnings (missing language, dates), detects RSS version.",
    category: "feeds",
    subgroup: "RSS & Atom",
    tier: ToolTier.CLIENT,
    keywords: ["rss", "feed", "validate", "check", "xml", "lint", "structure"],
    ui: { inputLanguage: "xml", outputRenderer: "json-tree" },
    examples: [
      {
        title: "Validate a minimal RSS 2.0 feed",
        description:
          "Check an RSS feed for required channel elements and item structure",
        input:
          '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0">\n  <channel>\n    <title>My Blog</title>\n    <link>https://example.com</link>\n    <description>A blog</description>\n    <item>\n      <title>Post 1</title>\n    </item>\n  </channel>\n</rss>',
        output:
          '{\n  "valid": true,\n  "version": "2.0",\n  "errors": [],\n  "warnings": [\n    "Missing recommended <language> in <channel>",\n    "Missing recommended date element in <channel>"\n  ],\n  "stats": {\n    "itemCount": 1,\n    "hasEnclosures": false,\n    "hasCategories": false\n  }\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
