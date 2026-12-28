import { cdata, escapeXml, feedRows } from "./feed-input";
import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const entry = z
  .object({
    title: z.string().min(1),
    link: z.string().optional(),
    summary: z.string().optional(),
    id: z.string().optional().describe("Defaults to the entry link"),
    updated: z
      .string()
      .optional()
      .describe("ISO timestamp or leave blank for now"),
    published: z.string().optional(),
    content: z.string().optional().describe("HTML content"),
    authorName: z.string().optional(),
  })
  .refine(
    (row) => row.link?.trim() || (row.id?.trim() && row.content?.trim()),
    "Add an entry link or both an ID and content."
  );

const inputSchema = z.object({
  title: z.string().default("My Feed"),
  link: z.string().default("https://example.com").describe("Website URL"),
  entries: feedRows(entry).describe(
    "Add articles or import an array of entries."
  ),
  authorName: z.string().default("Author"),
  authorEmail: z.string().optional(),
});

const outputSchema = z.object({
  output: z.string().describe("Generated Atom XML"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

function execute(input: Input): Output {
  const { entries } = input;
  const base = escapeXml(input.link.replace(/\/$/, ""));
  const now = new Date().toISOString();
  const lines: string[] = [];

  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push('<feed xmlns="http://www.w3.org/2005/Atom">');
  lines.push(`  <title>${escapeXml(input.title)}</title>`);
  lines.push(`  <link href="${escapeXml(input.link)}"/>`);
  lines.push(`  <link href="${base}/feed.atom" rel="self"/>`);
  lines.push(`  <id>${base}/</id>`);
  lines.push(`  <updated>${now}</updated>`);
  lines.push("  <author>");
  lines.push(`    <name>${escapeXml(input.authorName)}</name>`);
  if (input.authorEmail) {
    lines.push(`    <email>${escapeXml(input.authorEmail)}</email>`);
  }
  lines.push("  </author>");

  for (const entry of entries) {
    lines.push("  <entry>");
    if (entry.title) lines.push(`    <title>${escapeXml(entry.title)}</title>`);
    if (entry.link) {
      lines.push(`    <link href="${escapeXml(entry.link)}"/>`);
    }
    lines.push(`    <id>${escapeXml(entry.id || entry.link || "")}</id>`);
    lines.push(`    <updated>${escapeXml(entry.updated || now)}</updated>`);
    if (entry.published)
      lines.push(`    <published>${escapeXml(entry.published)}</published>`);
    if (entry.summary)
      lines.push(`    <summary>${escapeXml(entry.summary)}</summary>`);
    if (entry.content) {
      lines.push(`    <content type="html">${cdata(entry.content)}</content>`);
    }
    if (entry.authorName) {
      lines.push("    <author>");
      lines.push(`      <name>${escapeXml(entry.authorName)}</name>`);
      lines.push("    </author>");
    }
    lines.push("  </entry>");
  }

  lines.push("</feed>");

  return { output: lines.join("\n") };
}

export const atomGenerator = defineTool({
  meta: {
    id: "feeds/atom-generator",
    name: "Atom Generator",
    description:
      "Free online Atom feed generator — create valid Atom 1.0 XML feeds with entries, authors, and metadata instantly in your browser. No data is stored. Supports entry summaries, content, published dates, and per-entry authors.",
    category: "feeds",
    subgroup: "RSS & Atom",
    tier: ToolTier.CLIENT,
    keywords: [
      "atom",
      "feed",
      "generate",
      "xml",
      "syndication",
      "blog",
      "subscribe",
    ],
    ui: { outputRenderer: "code", outputLanguage: "xml" },
    examples: [
      {
        title: "Publish an engineering blog",
        description:
          "Generate an Atom feed with two entries and an author. The feed timestamp updates each time.",
        input: {
          title: "Build log",
          link: "https://blog.example.com",
          authorName: "Engineering team",
          entries: [
            {
              title: "Faster local builds",
              link: "https://blog.example.com/builds",
              summary: "Cache dependencies between tasks.",
              updated: "2025-01-07T12:00:00Z",
            },
            {
              title: "Keyboard shortcuts",
              link: "https://blog.example.com/keyboard",
              summary: "Navigate the editor without leaving the keyboard.",
              updated: "2025-01-06T12:00:00Z",
            },
          ],
        },
        outputKind: "variable",
        output:
          '<?xml version="1.0" encoding="UTF-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom">\n  <title>Build log</title>\n  <link href="https://blog.example.com"/>\n  <link href="https://blog.example.com/feed.atom" rel="self"/>\n  <id>https://blog.example.com/</id>\n  <updated>2026-01-15T12:00:00.000Z</updated>\n  <author>\n    <name>Engineering team</name>\n  </author>\n  <entry>\n    <title>Faster local builds</title>\n    <link href="https://blog.example.com/builds"/>\n    <id>https://blog.example.com/builds</id>\n    <updated>2025-01-07T12:00:00Z</updated>\n    <summary>Cache dependencies between tasks.</summary>\n  </entry>\n  <entry>\n    <title>Keyboard shortcuts</title>\n    <link href="https://blog.example.com/keyboard"/>\n    <id>https://blog.example.com/keyboard</id>\n    <updated>2025-01-06T12:00:00Z</updated>\n    <summary>Navigate the editor without leaving the keyboard.</summary>\n  </entry>\n</feed>',
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
