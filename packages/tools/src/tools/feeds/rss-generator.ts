import { cdata, escapeXml, feedRows } from "./feed-input";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const item = z
  .object({
    title: z.string().optional(),
    link: z.string().optional(),
    description: z.string().optional(),
    pubDate: z
      .string()
      .optional()
      .describe("Publication date, e.g. Mon, 06 Jan 2025 12:00:00 GMT"),
    guid: z.string().optional().describe("Defaults to the item link"),
    author: z.string().optional(),
    category: z.string().optional(),
    enclosure: z
      .object({
        url: z.string().min(1),
        type: z.string().min(1).describe("MIME type, e.g. audio/mpeg"),
        length: z
          .preprocess(
            (value) =>
              typeof value === "number" && Number.isSafeInteger(value)
                ? String(value)
                : value,
            z.string().regex(/^\d+$/, "Enter the file size in bytes.")
          )
          .describe("File size in bytes"),
      })
      .optional(),
  })
  .refine(
    (row) => row.title?.trim() || row.description?.trim(),
    "Add an item title or description."
  );

const inputSchema = z.object({
  title: z.string().default("My Feed"),
  link: z.string().default("https://example.com").describe("Website URL"),
  items: feedRows(item).describe("Add articles or import an array of items."),
  description: z.string().default("A sample RSS feed"),
  language: z.string().default("en-us").describe("Language code, e.g. en-us"),
});

const outputSchema = z.object({
  output: z.string().describe("Generated RSS XML"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function execute(input: Input): Output {
  const { items } = input;
  const lines: string[] = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push('<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">');
  lines.push("  <channel>");
  lines.push(`    <title>${escapeXml(input.title)}</title>`);
  lines.push(`    <link>${escapeXml(input.link)}</link>`);
  lines.push(`    <description>${escapeXml(input.description)}</description>`);
  lines.push(`    <language>${escapeXml(input.language)}</language>`);
  lines.push(`    <lastBuildDate>${new Date().toUTCString()}</lastBuildDate>`);
  lines.push(
    `    <atom:link href="${escapeXml(input.link.replace(/\/$/, ""))}/feed.xml" rel="self" type="application/rss+xml"/>`
  );

  for (const item of items) {
    lines.push("    <item>");
    if (item.title) lines.push(`      <title>${escapeXml(item.title)}</title>`);
    if (item.link) lines.push(`      <link>${escapeXml(item.link)}</link>`);
    if (item.description)
      lines.push(`      <description>${cdata(item.description)}</description>`);
    if (item.pubDate)
      lines.push(`      <pubDate>${escapeXml(item.pubDate)}</pubDate>`);
    if (item.guid) {
      lines.push(`      <guid>${escapeXml(item.guid)}</guid>`);
    } else if (item.link) {
      lines.push(`      <guid>${escapeXml(item.link)}</guid>`);
    }
    if (item.author)
      lines.push(`      <author>${escapeXml(item.author)}</author>`);
    if (item.category)
      lines.push(`      <category>${escapeXml(item.category)}</category>`);
    if (item.enclosure) {
      const { url, type, length } = item.enclosure;
      lines.push(
        `      <enclosure url="${escapeXml(url)}" length="${length}" type="${escapeXml(type)}"/>`
      );
    }
    lines.push("    </item>");
  }

  lines.push("  </channel>");
  lines.push("</rss>");

  return { output: lines.join("\n") };
}

export const rssGenerator = defineTool({
  meta: {
    id: "feeds/rss-generator",
    name: "RSS Generator",
    description:
      "Free online RSS feed generator — create valid RSS 2.0 XML feeds with items, categories, and enclosures instantly in your browser. No data is stored. Supports item descriptions, publication dates, GUIDs, authors, and Atom self-links.",
    category: "feeds",
    subgroup: "RSS & Atom",
    tier: ToolTier.CLIENT,
    keywords: [
      "rss",
      "feed",
      "generate",
      "xml",
      "syndication",
      "blog",
      "podcast",
    ],
    ui: { outputRenderer: "code", outputLanguage: "xml" },
    examples: [
      {
        title: "Release notes and audio",
        description:
          "Build a release feed with two articles and a podcast enclosure. The build timestamp updates each time.",
        input: {
          title: "Release notebook",
          link: "https://news.example.com",
          description: "Engineering updates and interviews",
          language: "en-us",
          items: [
            {
              title: "Streaming exports in version 2.1",
              link: "https://news.example.com/exports",
              description:
                "Large CSV files now download as the server writes them.",
              category: "Releases",
              pubDate: "Tue, 07 Jan 2025 12:00:00 GMT",
            },
            {
              title: "Inside the query planner",
              link: "https://news.example.com/planner",
              description:
                "Listen to the team explain how a database chooses an index.",
              category: "Podcast",
              pubDate: "Mon, 06 Jan 2025 12:00:00 GMT",
              enclosure: {
                url: "https://news.example.com/planner.mp3",
                length: "8731200",
                type: "audio/mpeg",
              },
            },
          ],
        },
        outputKind: "variable",
        output:
          '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n  <channel>\n    <title>Release notebook</title>\n    <link>https://news.example.com</link>\n    <description>Engineering updates and interviews</description>\n    <language>en-us</language>\n    <lastBuildDate>Thu, 15 Jan 2026 12:00:00 GMT</lastBuildDate>\n    <atom:link href="https://news.example.com/feed.xml" rel="self" type="application/rss+xml"/>\n    <item>\n      <title>Streaming exports in version 2.1</title>\n      <link>https://news.example.com/exports</link>\n      <description><![CDATA[Large CSV files now download as the server writes them.]]></description>\n      <pubDate>Tue, 07 Jan 2025 12:00:00 GMT</pubDate>\n      <guid>https://news.example.com/exports</guid>\n      <category>Releases</category>\n    </item>\n    <item>\n      <title>Inside the query planner</title>\n      <link>https://news.example.com/planner</link>\n      <description><![CDATA[Listen to the team explain how a database chooses an index.]]></description>\n      <pubDate>Mon, 06 Jan 2025 12:00:00 GMT</pubDate>\n      <guid>https://news.example.com/planner</guid>\n      <category>Podcast</category>\n      <enclosure url="https://news.example.com/planner.mp3" length="8731200" type="audio/mpeg"/>\n    </item>\n  </channel>\n</rss>',
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
