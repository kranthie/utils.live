import { marked, type Token, type Tokens } from "marked";
import { z } from "zod";
import { markdownContent } from "./document-lines";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Markdown string to convert to plain text"),
});

const outputSchema = z.object({
  output: z.string().describe("Plain text without markdown formatting"),
  charCount: z.number().describe("Character count of plain text"),
  wordCount: z.number().describe("Word count of plain text"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

/**
 * Strips markdown formatting from text to produce plain text.
 */
function stripMarkdown(markdown: string): string {
  let text = markdownContent(markdown);

  // Use Markdown tokens to distinguish prose from markup. Global replacements
  // would remove literal comparison signs, inline code and identifier underscores.
  function render(token: Token): string {
    switch (token.type) {
      case "def":
      case "hr":
      case "checkbox":
        return "";
      case "code":
        return (token as Tokens.Code).codeBlockStyle === "indented"
          ? (token as Tokens.Code).text
          : "";
      case "space":
        return token.raw;
      case "br":
        return "\n";
      case "html":
        if ((token as Tokens.HTML).block)
          return marked.Lexer.lexInline(token.raw).map(render).join("");
        return /^<br\b/i.test(token.raw) ? "\n" : "";
      case "table": {
        const { header, rows } = token as Tokens.Table;
        return [header, ...rows]
          .map((row) =>
            row.map((cell) => cell.tokens.map(render).join("")).join(" ")
          )
          .join("\n");
      }
      case "list":
        return (token as Tokens.List).items
          .map((item) => item.tokens.map(render).filter(Boolean).join("\n"))
          .join("\n");
      case "blockquote":
        return renderBlocks((token as Tokens.Blockquote).tokens);
      case "escape":
      case "codespan":
        return (token as Tokens.Codespan | Tokens.Escape).text;
      case "paragraph":
        if (/^\[\^[^\]]+\]:/.test(token.raw)) return "";
        break;
    }
    if ("tokens" in token && token.tokens)
      return token.tokens.map(render).join("");
    return token.raw
      .replace(/\[\^[^\]\n]+\]/g, "")
      .replace(/==([^\s=](?:[^=\n]*[^\s=])?)==/g, "$1")
      .replace(/\^([^\s^\n]+)\^/g, "$1");
  }
  function renderBlocks(tokens: Token[]): string {
    return tokens
      .map((token) => {
        const value = render(token);
        if (!value || value.endsWith("\n")) return value;
        return value + (token.raw.match(/\n+$/)?.[0] ?? "");
      })
      .join("");
  }
  text = renderBlocks(marked.lexer(text));

  // Normalize whitespace
  text = text.replace(/\n{3,}/g, "\n\n");
  text = text.replace(/[ \t]+/g, " ");

  // Trim lines
  text = text
    .split("\n")
    .map((line) => line.trim())
    .join("\n");

  return text.trim();
}

/**
 * Counts words in text.
 */
function countWords(text: string): number {
  const trimmed = text.trim();
  if (trimmed.length === 0) return 0;
  return trimmed.split(/\s+/).filter((w) => w.length > 0).length;
}

/**
 * Converts markdown to plain text.
 */
function execute(input: Input): Output {
  const output = stripMarkdown(input.input);

  return {
    output,
    charCount: output.length,
    wordCount: countWords(output),
  };
}

/**
 * Markdown to Plain Text tool.
 * Strips markdown formatting to get plain text.
 */
export const markdownToPlainText = defineTool({
  meta: {
    id: "markdown/to-plain-text",
    name: "Markdown to Plain Text",
    description:
      "Free online Markdown to plain text converter — strip all Markdown formatting including headers, bold, italic, links, images, code blocks, lists, and tables to get clean plain text instantly in your browser. No data is stored. Reports character and word counts.",
    category: "markdown",
    subgroup: "Core",
    tier: ToolTier.CLIENT,
    keywords: ["markdown", "plain", "text", "strip", "remove", "format", "md"],
    examples: [
      {
        title: "Strip markdown formatting",
        description: "Convert markdown to plain text",
        input:
          "# Hello World\n\nThis is **bold** and *italic* text with a [link](https://example.com).",
        output: "Hello World\n\nThis is bold and italic text with a link.",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
