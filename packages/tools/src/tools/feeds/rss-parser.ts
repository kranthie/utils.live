import { attribute, elements, feedRoot, textAt } from "./feed-xml";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("RSS feed XML content"),
});

const outputSchema = z.object({
  output: z.string().describe("Parsed RSS feed as JSON"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function execute(input: Input): Output {
  const root = feedRoot(input.input);
  const channel = Object.hasOwn(root, "channel")
    ? root
    : elements(root, "channel")[0];
  if (!channel) throw new Error("Missing RSS <channel> element");
  const items = elements(channel, "item").map((item) => {
    const enclosure = elements(item, "enclosure")[0];
    const url = attribute(enclosure, "url");
    return {
      title: textAt(item, "title"),
      link: textAt(item, "link"),
      description: textAt(item, "description"),
      pubDate: textAt(item, "pubDate") || undefined,
      guid: textAt(item, "guid") || undefined,
      author: textAt(item, "author") || textAt(item, "dc:creator") || undefined,
      category: textAt(item, "category") || undefined,
      enclosure: url
        ? {
            url,
            type: attribute(enclosure, "type"),
            length: attribute(enclosure, "length"),
          }
        : undefined,
    };
  });
  const feed = {
    title: textAt(channel, "title"),
    link: textAt(channel, "link"),
    description: textAt(channel, "description"),
    language: textAt(channel, "language") || undefined,
    lastBuildDate: textAt(channel, "lastBuildDate") || undefined,
    pubDate: textAt(channel, "pubDate") || undefined,
    generator: textAt(channel, "generator") || undefined,
    items,
    itemCount: items.length,
  };
  return { output: JSON.stringify(feed, null, 2) };
}

export const rssParser = defineTool({
  meta: {
    id: "feeds/rss-parser",
    name: "RSS Parser",
    description:
      "Free online RSS feed parser — paste RSS XML and get structured JSON with channel metadata and items instantly in your browser. No data is stored. Extracts titles, links, descriptions, authors, categories, and enclosures.",
    category: "feeds",
    subgroup: "RSS & Atom",
    tier: ToolTier.CLIENT,
    keywords: ["rss", "feed", "parse", "xml", "syndication", "json", "convert"],
    ui: { inputLanguage: "xml", outputLanguage: "json" },
    examples: [
      {
        title: "Parse single-item RSS 2.0 feed to JSON",
        description:
          "Extract channel title, link, description, and items from an RSS feed",
        input:
          '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0">\n  <channel>\n    <title>My Blog</title>\n    <link>https://example.com</link>\n    <description>A personal blog</description>\n    <item>\n      <title>Hello World</title>\n      <link>https://example.com/hello</link>\n      <description>My first post</description>\n    </item>\n  </channel>\n</rss>',
        output:
          '{"output":"{\\n  \\"title\\": \\"My Blog\\",\\n  \\"link\\": \\"https://example.com\\",\\n  \\"description\\": \\"A personal blog\\",\\n  \\"items\\": [\\n    {\\n      \\"title\\": \\"Hello World\\",\\n      \\"link\\": \\"https://example.com/hello\\",\\n      \\"description\\": \\"My first post\\"\\n    }\\n  ],\\n  \\"itemCount\\": 1\\n}"}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
