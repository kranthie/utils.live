import {
  attribute,
  elements,
  feedRoot,
  textAt,
  type Element,
} from "./feed-xml";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input: z.string().describe("Atom feed XML content"),
});

const outputSchema = z.object({
  output: z.string().describe("Parsed Atom feed as JSON"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function link(node: Element): string {
  const links = elements(node, "link").filter((row) => attribute(row, "href"));
  const alternate = links.find((row) =>
    ["", "alternate"].includes(attribute(row, "rel"))
  );
  return attribute(alternate ?? links[0], "href");
}

function execute(input: Input): Output {
  const root = feedRoot(input.input);
  const single = Object.hasOwn(root, "entry");
  if (!single && !Object.hasOwn(root, "feed"))
    throw new Error("Input does not appear to be Atom XML");
  const entries = (single ? [root] : elements(root, "entry")).map((item) => {
    const content = textAt(item, "content");
    const name = textAt(elements(item, "author")[0], "name");
    const categories = elements(item, "category")
      .map((row) => attribute(row, "term"))
      .filter(Boolean);
    return {
      title: textAt(item, "title"),
      id: textAt(item, "id"),
      link: link(item),
      updated: textAt(item, "updated"),
      published: textAt(item, "published") || undefined,
      summary: textAt(item, "summary") || undefined,
      content: content || undefined,
      contentType: content
        ? attribute(elements(item, "content")[0], "type") || "text"
        : undefined,
      author: name ? { name } : undefined,
      categories: categories.length ? categories : undefined,
    };
  });
  const author = elements(root, "author")[0];
  const name = textAt(author, "name");
  const feed = {
    title: textAt(root, "title"),
    subtitle: textAt(root, "subtitle") || undefined,
    id: textAt(root, "id"),
    updated: textAt(root, "updated"),
    link: link(root),
    author: name
      ? { name, email: textAt(author, "email") || undefined }
      : undefined,
    generator: textAt(root, "generator") || undefined,
    entries,
    entryCount: entries.length,
  };
  return { output: JSON.stringify(feed, null, 2) };
}

export const atomParser = defineTool({
  meta: {
    id: "feeds/atom-parser",
    name: "Atom Parser",
    description:
      "Free online Atom feed parser — paste Atom XML and get structured JSON with feed metadata, entries, and authors instantly in your browser. No data is stored. Extracts titles, links, summaries, content, categories, and publication dates.",
    category: "feeds",
    subgroup: "RSS & Atom",
    tier: ToolTier.CLIENT,
    keywords: [
      "atom",
      "feed",
      "parse",
      "xml",
      "syndication",
      "json",
      "convert",
    ],
    ui: { inputLanguage: "xml", outputLanguage: "json" },
    examples: [
      {
        title: "Parse single-entry Atom feed to JSON",
        description:
          "Extract feed title, link, and entry details from an Atom 1.0 XML feed",
        input:
          '<?xml version="1.0" encoding="UTF-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom">\n  <title>My Blog</title>\n  <id>https://example.com/</id>\n  <updated>2024-01-16T00:00:00Z</updated>\n  <author><name>Publisher</name></author>\n  <link href="https://example.com"/>\n  <entry>\n    <title>Hello World</title>\n    <id>https://example.com/hello</id>\n    <link href="https://example.com/hello"/>\n    <updated>2024-01-15T00:00:00Z</updated>\n    <summary>First post</summary>\n  </entry>\n</feed>',
        output:
          '{\n  "title": "My Blog",\n  "id": "https://example.com/",\n  "updated": "2024-01-16T00:00:00Z",\n  "link": "https://example.com",\n  "author": {\n    "name": "Publisher"\n  },\n  "entries": [\n    {\n      "title": "Hello World",\n      "id": "https://example.com/hello",\n      "link": "https://example.com/hello",\n      "updated": "2024-01-15T00:00:00Z",\n      "summary": "First post"\n    }\n  ],\n  "entryCount": 1\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
