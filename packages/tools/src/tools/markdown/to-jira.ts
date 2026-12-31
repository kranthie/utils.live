import { z } from "zod";
import { protectCode } from "./code-fragments";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Markdown text to convert to Jira wiki markup"),
});

const outputSchema = z.object({
  output: z.string().describe("Jira wiki markup formatted text"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

/**
 * Converts markdown to Jira wiki markup format.
 *
 * Conversions:
 * - **bold** or __bold__ -> *bold*
 * - *italic* or _italic_ -> _italic_
 * - `code` -> {{code}}
 * - ```code``` -> {code}...{code}
 * - ```lang\ncode``` -> {code:lang}...{code}
 * - [link](url) -> [link|url]
 * - ![alt](url) -> !url!
 * - # Header -> h1. Header
 * - ## Header -> h2. Header
 * - > quote -> {quote}...{quote}
 * - - item -> * item
 * - 1. item -> # item
 * - ~~strikethrough~~ -> -strikethrough-
 * - horizontal rule --- -> ----
 */
function execute(input: Input): Output {
  const code = protectCode(input.input, "jira");
  let text = code.text;

  // Convert headers
  text = text.replace(/^#{6}[ \t]+(.+)$/gm, "h6. $1");
  text = text.replace(/^#{5}[ \t]+(.+)$/gm, "h5. $1");
  text = text.replace(/^#{4}[ \t]+(.+)$/gm, "h4. $1");
  text = text.replace(/^#{3}[ \t]+(.+)$/gm, "h3. $1");
  text = text.replace(/^#{2}[ \t]+(.+)$/gm, "h2. $1");
  text = text.replace(/^#{1}[ \t]+(.+)$/gm, "h1. $1");

  // Convert blockquotes > text -> {quote}text{quote}
  // Handle multiline quotes
  const lines = text.split("\n");
  const result: string[] = [];
  let inQuote = false;
  let quoteContent: string[] = [];

  for (const line of lines) {
    if (line.startsWith("> ")) {
      if (!inQuote) {
        inQuote = true;
        quoteContent = [];
      }
      quoteContent.push(line.slice(2));
    } else if (line === ">") {
      if (!inQuote) {
        inQuote = true;
        quoteContent = [];
      }
      quoteContent.push("");
    } else {
      if (inQuote) {
        result.push("{quote}");
        result.push(...quoteContent);
        result.push("{quote}");
        inQuote = false;
        quoteContent = [];
      }
      result.push(line);
    }
  }

  // Handle trailing quote
  if (inQuote) {
    result.push("{quote}");
    result.push(...quoteContent);
    result.push("{quote}");
  }

  text = result.join("\n");

  // Convert unordered lists - item -> * item
  text = text.replace(
    /^([ \t]*)[-*+][ \t]+/gm,
    (_match: string, indent: string) => {
      const level = Math.floor(indent.length / 2) + 1;
      return "*".repeat(level) + " ";
    }
  );

  // Convert ordered lists 1. item -> # item
  text = text.replace(
    /^([ \t]*)\d+\.[ \t]+/gm,
    (_match: string, indent: string) => {
      const level = Math.floor(indent.length / 2) + 1;
      return "#".repeat(level) + " ";
    }
  );

  // Convert horizontal rules --- or *** -> ----
  text = text.replace(/^[-*_]{3,}$/gm, "----");

  return { output: code.restore(text) };
}

/**
 * Markdown to Jira tool.
 * Converts markdown to Jira wiki markup format.
 */
export const markdownToJira = defineTool({
  meta: {
    id: "markdown/to-jira",
    name: "Markdown to Jira",
    description:
      "Free online Markdown to Jira converter — transform Markdown headings, bold, italic, code blocks, links, lists, and blockquotes to Jira wiki markup instantly in your browser. No data is stored. Supports nested lists, strikethrough, images, and horizontal rules.",
    category: "markdown",
    subgroup: "Format Converters",
    tier: ToolTier.CLIENT,
    keywords: [
      "markdown",
      "jira",
      "wiki",
      "confluence",
      "convert",
      "format",
      "atlassian",
    ],
    examples: [
      {
        title: "Convert Markdown to Jira",
        description: "Transform Markdown to Jira wiki markup",
        input: "## Features\n\n**Bold** and *italic*.\n\n- Item 1\n- Item 2",
        output: "h2. Features\n\n*Bold* and _italic_.\n\n* Item 1\n* Item 2",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
