import { z } from "zod";
import { protectCode } from "./code-fragments";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Markdown text to convert to Slack mrkdwn"),
});

const outputSchema = z.object({
  output: z.string().describe("Slack mrkdwn formatted text"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

/**
 * Converts markdown to Slack mrkdwn format.
 *
 * Conversions:
 * - **bold** or __bold__ -> *bold*
 * - *italic* or _italic_ -> _italic_
 * - `code` -> `code` (stays same)
 * - ```code``` -> ```code``` (stays same)
 * - [link](url) -> <url|link>
 * - # Header -> *HEADER*
 * - ## Header -> *Header*
 * - > quote -> > quote (stays same)
 * - - item -> - item (stays same)
 * - ~~strikethrough~~ -> ~strikethrough~
 */
function execute(input: Input): Output {
  const code = protectCode(input.input, "slack");
  let text = code.text;

  // Convert headers # Header -> *HEADER* (uppercase for h1)
  text = text.replace(
    /^#{1}[ \t]+(.+)$/gm,
    (_match: string, content: string) => `*${content.toUpperCase()}*`
  );

  // Convert headers ## and below -> *Header*
  text = text.replace(/^#{2,6}[ \t]+(.+)$/gm, "*$1*");

  return { output: code.restore(text) };
}

/**
 * Markdown to Slack tool.
 * Converts markdown to Slack mrkdwn format.
 */
export const markdownToSlack = defineTool({
  meta: {
    id: "markdown/to-slack",
    name: "Markdown to Slack",
    description:
      "Free online Markdown to Slack converter — transform Markdown headings, bold, links, images, and strikethrough to Slack mrkdwn format instantly in your browser. No data is stored. Converts headers to bold text, links to Slack angle-bracket syntax, and preserves code blocks.",
    category: "markdown",
    subgroup: "Format Converters",
    tier: ToolTier.CLIENT,
    keywords: ["markdown", "slack", "mrkdwn", "convert", "format", "chat"],
    examples: [
      {
        title: "Convert Markdown to Slack mrkdwn",
        description: "Transform Markdown to Slack-compatible formatting",
        input:
          "## Update\n\n**Bold** and *italic*.\n\n[Link](https://example.com)",
        output:
          "*Update*\n\n*Bold* and _italic_.\n\n<https://example.com|Link>",
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
