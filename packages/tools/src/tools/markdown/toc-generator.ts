import { marked, type Token } from "marked";
import { z } from "zod";
import { fenceLines, markdownContent } from "./document-lines";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Markdown content to extract headings from"),
});

const headingSchema = z.object({
  level: z.number().describe("Heading level (1-6)"),
  text: z.string().describe("Heading text"),
  slug: z.string().describe("URL-friendly slug for linking"),
});

const outputSchema = z.object({
  toc: z.string().describe("Generated table of contents in Markdown format"),
  headings: z.array(headingSchema).describe("Array of extracted headings"),
});

const optionsSchema = z.object({
  maxDepth: z
    .number()
    .min(1)
    .max(6)
    .default(6)
    .describe("Maximum heading depth to include (1-6)"),
  ordered: z
    .boolean()
    .default(false)
    .describe("Use ordered list (1. 2. 3.) instead of bullets"),
  linkPrefix: z
    .string()
    .default("")
    .describe("Prefix to prepend to anchor links"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

interface Heading {
  level: number;
  text: string;
  slug: string;
}

/**
 * Generate a URL-friendly slug from heading text.
 */
function generateSlug(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFC")
    .replace(/[^\p{L}\p{M}\p{N}_\s-]/gu, "") // Remove special characters
    .replace(/\s+/g, "-") // Replace spaces with dashes
    .replace(/-+/g, "-") // Replace multiple dashes with single
    .replace(/^-|-$/g, ""); // Remove leading/trailing dashes
}

/**
 * Extract headings from markdown content.
 */
function extractHeadings(markdown: string): Heading[] {
  const headings: Heading[] = [];
  const lines = markdownContent(markdown).split(/\r?\n/);
  const fences = fenceLines(lines);
  const used = new Set<string>();
  const nextIndex = new Map<string, number>();

  for (const [index, line] of lines.entries()) {
    if (fences[index]) continue;
    const match = line
      .trimEnd()
      .match(/^ {0,3}(#{1,6})[ \t]+(.+?)(?:[ \t]+#+)?$/);
    if (match) {
      const hashes = match[1];
      const headingText = match[2];
      if (hashes && headingText) {
        const level = hashes.length;
        // Read link labels without their destinations. A second Markdown
        // link in a TOC label makes the outer anchor stop working.
        const inline = marked.Lexer.lexInline(headingText);
        const label = (token: Token, slug: boolean): string => {
          if (token.type === "codespan") return slug ? "" : token.raw;
          if (token.type === "html") return "";
          if ("tokens" in token && token.tokens)
            return token.tokens.map((t) => label(t, slug)).join("");
          return token.raw;
        };
        const text = inline
          .map((t) => label(t, true))
          .join("")
          .trim();
        const caption = inline
          .map((t) => label(t, false))
          .join("")
          .trim();

        const base = generateSlug(text || caption);
        let slug = base;
        let suffix = nextIndex.get(base) ?? 1;
        while (used.has(slug)) slug = base + "-" + suffix++;
        used.add(slug);
        nextIndex.set(base, suffix);
        headings.push({
          level,
          text: caption,
          slug,
        });
      }
    }
  }

  return headings;
}

/**
 * Generate table of contents from headings.
 */
function generateToc(
  headings: Heading[],
  maxDepth: number,
  ordered: boolean,
  linkPrefix: string
): string {
  const filteredHeadings = headings.filter((h) => h.level <= maxDepth);

  if (filteredHeadings.length === 0) {
    return "";
  }

  // Find minimum heading level to use as base
  const minLevel = Math.min(...filteredHeadings.map((h) => h.level));

  const lines: string[] = [];

  for (let i = 0; i < filteredHeadings.length; i++) {
    const heading = filteredHeadings[i];
    if (heading) {
      const indent = "  ".repeat(heading.level - minLevel);
      const marker = ordered ? `${i + 1}.` : "-";
      const link = `${linkPrefix}#${heading.slug}`;
      lines.push(`${indent}${marker} [${heading.text}](${link})`);
    }
  }

  return lines.join("\n");
}

/**
 * Generates a table of contents from Markdown headings.
 */
function execute(input: Input, options?: Options): Output {
  const maxDepth = options?.maxDepth ?? 6;
  const ordered = options?.ordered ?? false;
  const linkPrefix = options?.linkPrefix ?? "";

  const headings = extractHeadings(input.input);
  const toc = generateToc(headings, maxDepth, ordered, linkPrefix);

  return {
    toc,
    headings: headings.filter((h) => h.level <= maxDepth),
  };
}

/**
 * Markdown TOC Generator tool.
 * Generates a table of contents from Markdown headings.
 */
export const markdownTocGenerator = defineTool({
  meta: {
    id: "markdown/toc-generator",
    name: "Markdown TOC Generator",
    description:
      "Free online Markdown TOC generator — generate a table of contents with anchor links from Markdown headings instantly in your browser. No data is stored. Supports configurable max depth, ordered/unordered lists, and link prefixes for nested documents.",
    category: "markdown",
    subgroup: "Core",
    tier: ToolTier.CLIENT,
    keywords: ["markdown", "toc", "table of contents", "headings", "outline"],
    examples: [
      {
        title: "Generate table of contents",
        description: "Create a TOC from Markdown headings",
        input:
          "# Introduction\n\n## Getting Started\n\n### Installation\n\n## Usage",
        output:
          '{\n  "toc": "- [Introduction](#introduction)\\n  - [Getting Started](#getting-started)\\n    - [Installation](#installation)\\n  - [Usage](#usage)",\n  "headings": [\n    {\n      "level": 1,\n      "text": "Introduction",\n      "slug": "introduction"\n    },\n    {\n      "level": 2,\n      "text": "Getting Started",\n      "slug": "getting-started"\n    },\n    {\n      "level": 3,\n      "text": "Installation",\n      "slug": "installation"\n    },\n    {\n      "level": 2,\n      "text": "Usage",\n      "slug": "usage"\n    }\n  ]\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
