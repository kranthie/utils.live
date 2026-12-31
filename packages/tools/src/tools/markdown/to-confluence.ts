import { parseTable, protectBoundary } from "./table-lines";
import { fenceLines } from "./document-lines";
import { z } from "zod";
import { protectCode } from "./code-fragments";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Markdown text to convert"),
});

const outputSchema = z.object({
  output: z.string().describe("Confluence wiki markup"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

/**
 * Converts Markdown to Confluence wiki markup.
 */
function convertMarkdownToConfluence(markdown: string): string {
  const code = protectCode(markdown, "confluence");
  let result = code.text;

  const eol = result.includes("\r\n") ? "\r\n" : "\n";
  const source = result.split(/\r?\n/);
  const fences = fenceLines(source);
  const rows: string[] = [];
  for (let i = 0; i < source.length; i++) {
    const table = parseTable(source, i, fences);
    if (!table) {
      rows.push(source[i]!);
      continue;
    }
    rows.push("||" + table.headers.map(protectBoundary).join("||") + "||");
    for (const row of table.rows)
      rows.push("|" + row.map(protectBoundary).join("|") + "|");
    i = table.endIndex;
  }

  result = rows.join(eol);

  // Headers
  result = result.replace(/^###### (.+)$/gm, "h6. $1");
  result = result.replace(/^##### (.+)$/gm, "h5. $1");
  result = result.replace(/^#### (.+)$/gm, "h4. $1");
  result = result.replace(/^### (.+)$/gm, "h3. $1");
  result = result.replace(/^## (.+)$/gm, "h2. $1");
  result = result.replace(/^# (.+)$/gm, "h1. $1");

  // Blockquotes
  result = result.replace(/^> (.+)$/gm, "{quote}$1{quote}");
  // Multi-line blockquotes
  result = result.replace(
    /^(> .+\n)+/gm,
    (match) =>
      "{quote}\n" +
      match
        .split("\n")
        .map((l) => l.replace(/^> /, ""))
        .join("\n") +
      "{quote}\n"
  );

  // Process tasks before the general list rule consumes their markers.
  result = result
    .replace(/^- \[[xX]\] (.+)$/gm, "(/) $1")
    .replace(/^- \[ \] (.+)$/gm, "(x) $1");

  // Unordered lists
  result = result.replace(
    /^([ \t]*)[-*+] (.+)$/gm,
    (_match: string, indent: string, content: string) => {
      const level = Math.floor(indent.length / 2) + 1;
      return "*".repeat(level) + " " + content;
    }
  );

  // Ordered lists
  result = result.replace(
    /^([ \t]*)\d+\. (.+)$/gm,
    (_match: string, indent: string, content: string) => {
      const level = Math.floor(indent.length / 2) + 1;
      return "#".repeat(level) + " " + content;
    }
  );

  // Horizontal rules
  result = result.replace(/^(-{3,}|_{3,}|\*{3,})$/gm, "----");

  return code.restore(result.trim());
}

/**
 * Converts markdown to Confluence wiki format.
 */
function execute(input: Input): Output {
  const output = convertMarkdownToConfluence(input.input);
  return { output };
}

/**
 * Markdown to Confluence Converter tool.
 * Converts Markdown to Confluence wiki markup.
 */
export const markdownToConfluence = defineTool({
  meta: {
    id: "markdown/to-confluence",
    name: "Markdown to Confluence",
    description:
      "Free online Markdown to Confluence converter — transform Markdown headings, bold, italic, code blocks, links, lists, and tables to Confluence wiki markup instantly in your browser. No data is stored. Supports task lists, strikethrough, horizontal rules, and images.",
    category: "markdown",
    subgroup: "Additional",
    tier: ToolTier.CLIENT,
    keywords: ["markdown", "confluence", "wiki", "atlassian", "convert"],
    examples: [
      {
        title: "Convert Markdown to Confluence",
        description: "Transform Markdown to Confluence wiki markup",
        input:
          "## Features\n\n**Bold** and *italic* text.\n\n- Item 1\n- Item 2",
        output:
          "h2. Features\n\n*Bold* and _italic_ text.\n\n* Item 1\n* Item 2",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
