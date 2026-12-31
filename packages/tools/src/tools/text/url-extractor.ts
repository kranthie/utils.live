import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Text to extract URLs from"),
});

const outputSchema = z.object({
  urls: z.array(z.string()).describe("Extracted URLs"),
  count: z.number().describe("Number of URLs found"),
  unique: z.array(z.string()).describe("Unique URLs"),
  domains: z.array(z.string()).describe("Unique domains"),
  protocols: z.array(z.string()).describe("Protocols found"),
});

const optionsSchema = z.object({
  unique: z.boolean().default(true).describe("Return only unique URLs"),
  includeProtocolless: z
    .boolean()
    .default(true)
    .describe("Include www. URLs without protocol"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;

const URL_REGEX = /\b(?:https?:\/\/|www\.)[^\s<>[\]"']+/gi;

function cleanURL(url: string): string {
  // Keep balanced parentheses in paths such as /wiki/Title_(film).
  let unmatched = 0;
  for (const c of url) {
    if (c === ")") unmatched++;
    if (c === "(") unmatched--;
  }
  let end = url.length;
  while (end > 0) {
    const c = url[end - 1]!;
    if (c === ")" && unmatched > 0) unmatched--;
    else if (!".,;:!?}".includes(c)) break;
    end--;
  }
  return url.slice(0, end);
}

function extractDomain(url: string): string {
  try {
    const normalized = /^www\./i.test(url) ? `https://${url}` : url;
    const parsed = new URL(normalized);
    return parsed.hostname;
  } catch {
    const match = url.match(/(?:https?:\/\/)?(?:www\.)?([^/\s]+)/i);
    return match?.[1] || url;
  }
}

function extractProtocol(url: string): string {
  const match = url.match(/^(https?):\/\//i);
  return match?.[1]?.toLowerCase() || "none";
}

/**
 * Extracts URLs from text.
 */
function execute(input: Input, options?: Options): Output {
  const uniqueOnly = options?.unique ?? true;
  const includeProtocolless = options?.includeProtocolless ?? true;

  let urls = (input.input.match(URL_REGEX) ?? [])
    .filter((url) => includeProtocolless || !/^www\./i.test(url))
    .map(cleanURL);

  const unique = [...new Set(urls)];
  const domains = [...new Set(unique.map(extractDomain))];
  const protocols = [...new Set(unique.map(extractProtocol))];

  if (uniqueOnly) {
    urls = unique;
  }

  return {
    urls,
    count: urls.length,
    unique,
    domains,
    protocols,
  };
}

/**
 * URL Extractor tool.
 * Extracts URLs from text.
 */
export const urlExtractor = defineTool({
  meta: {
    id: "text/url-extractor",
    name: "URL Extractor",
    description:
      "Free online URL extractor — find and extract all web links from text instantly in your browser. No data is stored. Detects HTTP/HTTPS URLs and www addresses, returns unique URLs, domains, and protocols.",
    category: "text",
    subgroup: "Extraction",
    tier: ToolTier.CLIENT,
    keywords: ["url", "extract", "link", "http", "web"],
    examples: [
      {
        title: "Extract URLs from text",
        description: "Find all web links in a paragraph",
        input:
          "Visit https://example.com or http://docs.example.com/guide for more info.",
        output:
          '{\n  "urls": [\n    "https://example.com",\n    "http://docs.example.com/guide"\n  ],\n  "count": 2,\n  "unique": [\n    "https://example.com",\n    "http://docs.example.com/guide"\n  ],\n  "domains": [\n    "example.com",\n    "docs.example.com"\n  ],\n  "protocols": [\n    "https",\n    "http"\n  ]\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
