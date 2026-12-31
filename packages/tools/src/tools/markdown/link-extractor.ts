import { markdownContent } from "./document-lines";
import { z } from "zod";
import { marked, type Tokens } from "marked";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Markdown content to extract links from"),
});

const linkSchema = z.object({
  url: z.string().describe("Link URL"),
  text: z.string().describe("Link text"),
  title: z.string().nullable().describe("Link title (if present)"),
});

const outputSchema = z.object({
  links: z.array(linkSchema).describe("Array of extracted links"),
  count: z.number().describe("Total number of links found"),
  uniqueUrls: z.array(z.string()).describe("Unique URLs"),
  uniqueDomains: z.array(z.string()).describe("Unique domains"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

interface Link {
  url: string;
  text: string;
  title: string | null;
}

/**
 * Extract domain from URL.
 */
function extractDomain(url: string): string | null {
  if (!/^(?:https?:)?\/\//i.test(url)) return null;
  try {
    return new URL(url.startsWith("//") ? "https:" + url : url).hostname;
  } catch {
    return null;
  }
}

function extractLinks(markdown: string): Link[] {
  const links: Link[] = [];
  void marked.walkTokens(marked.lexer(markdownContent(markdown)), (token) => {
    if (token.type === "link") {
      const link = token as Tokens.Link;
      links.push({
        text: link.text,
        url: link.href,
        title: link.title ?? null,
      });
    }
  });
  return links;
}

/**
 * Extracts all links from Markdown content.
 */
function execute(input: Input): Output {
  const links = extractLinks(input.input);

  const urls = links.map((l) => l.url);
  const uniqueUrls = [...new Set(urls)];

  const domains = links
    .map((l) => extractDomain(l.url))
    .filter((d): d is string => d !== null);
  const uniqueDomains = [...new Set(domains)];

  return {
    links,
    count: links.length,
    uniqueUrls,
    uniqueDomains,
  };
}

/**
 * Markdown Link Extractor tool.
 * Extracts all links from Markdown content.
 */
export const markdownLinkExtractor = defineTool({
  meta: {
    id: "markdown/link-extractor",
    name: "Markdown Link Extractor",
    description:
      "Free online Markdown link extractor — find and list all hyperlinks including inline links, reference links, and autolinks from Markdown documents instantly in your browser. No data is stored. Reports link text, URLs, unique URLs, and unique domains.",
    category: "markdown",
    subgroup: "Core",
    tier: ToolTier.CLIENT,
    keywords: ["markdown", "link", "extract", "url", "href"],
    examples: [
      {
        title: "Extract links from Markdown",
        description: "Find all hyperlinks in a Markdown document",
        input:
          "Check [our docs](https://docs.example.com) and [GitHub](https://github.com/org/repo).",
        output:
          '{\n  "links": [\n    {\n      "text": "our docs",\n      "url": "https://docs.example.com",\n      "title": null\n    },\n    {\n      "text": "GitHub",\n      "url": "https://github.com/org/repo",\n      "title": null\n    }\n  ],\n  "count": 2,\n  "uniqueUrls": [\n    "https://docs.example.com",\n    "https://github.com/org/repo"\n  ],\n  "uniqueDomains": [\n    "docs.example.com",\n    "github.com"\n  ]\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
