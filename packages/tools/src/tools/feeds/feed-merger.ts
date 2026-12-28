import { z } from "zod";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const inputSchema = z.object({
  input1: z.string().describe("First feed (JSON with items/entries array)"),
  input2: z.string().describe("Second feed (JSON with items/entries array)"),
});

const outputSchema = z.object({
  original: z.string().describe("First feed info"),
  modified: z.string().describe("Second feed info"),
  output: z.string().describe("Merged feed entries as JSON"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;

type Entry = Record<string, unknown>;
interface Feed {
  title: string;
  entries: Entry[];
}

function parseFeed(text: string, label: string): Feed {
  let data: unknown;
  try {
    data = JSON.parse(text) as unknown;
  } catch {
    throw new Error("Invalid JSON in " + label + " input");
  }
  const feed = data && typeof data === "object" ? (data as Entry) : {};
  const entries: unknown = Array.isArray(data)
    ? data
    : (feed.items ?? feed.entries);
  if (
    !Array.isArray(entries) ||
    entries.some(
      (item) => !item || typeof item !== "object" || Array.isArray(item)
    )
  )
    throw new Error("Expected an array of articles in the " + label + " feed.");
  return {
    title: typeof feed.title === "string" ? feed.title : "Untitled",
    entries: entries as Entry[],
  };
}

function getDateValue(entry: Entry): number {
  for (const value of [
    entry.pubDate,
    entry.updated,
    entry.published,
    entry.date_published,
    entry.date_modified,
    entry.date,
  ]) {
    if (typeof value !== "string" && typeof value !== "number") continue;
    const stamp = new Date(value).getTime();
    if (Number.isFinite(stamp)) return stamp;
  }
  return Number.NEGATIVE_INFINITY;
}

function identity(entry: Entry): string {
  for (const value of [entry.guid, entry.id, entry.link, entry.url]) {
    if (
      (typeof value === "string" && value.trim()) ||
      typeof value === "number"
    )
      return "id:" + String(value);
  }
  // An empty ID or a reused title is not enough to discard an article.
  return "body:" + JSON.stringify(entry);
}

function getFeedInfo(feed: Feed): string {
  return feed.title + " (" + feed.entries.length + " entries)";
}

function execute(input: Input): Output {
  if (!input.input1.trim() || !input.input2.trim()) {
    throw new Error("Both inputs are required");
  }

  const feed1 = parseFeed(input.input1, "first");
  const feed2 = parseFeed(input.input2, "second");

  // Merge and deduplicate
  const seen = new Set<string>();
  const merged: Array<Record<string, unknown>> = [];

  for (const entry of [...feed1.entries, ...feed2.entries]) {
    const key = identity(entry);
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(entry);
    }
  }

  // Sort by date (newest first)
  merged.sort((a, b) => getDateValue(b) - getDateValue(a));

  const result: Record<string, unknown> = {
    title: `${feed1.title} + ${feed2.title}`,
    mergedAt: new Date().toISOString(),
    totalEntries: merged.length,
    entries: merged,
  };

  return {
    original: getFeedInfo(feed1),
    modified: getFeedInfo(feed2),
    output: JSON.stringify(result, null, 2),
  };
}

export const feedMerger = defineTool({
  meta: {
    id: "feeds/feed-merger",
    name: "Feed Merger",
    description:
      "Free online feed merger — combine entries from two JSON feeds, deduplicate by ID/link, and sort by date instantly in your browser. No data is stored. Accepts feeds with items or entries arrays and merges them into a unified list.",
    category: "feeds",
    subgroup: "RSS & Atom",
    tier: ToolTier.CLIENT,
    keywords: [
      "feed",
      "merge",
      "combine",
      "rss",
      "atom",
      "deduplicate",
      "json",
    ],
    ui: { outputRenderer: "code", outputLanguage: "json" },
    examples: [
      {
        title: "Merge two blog feeds",
        description:
          "Combine entries from two JSON feeds and deduplicate by entry ID",
        input: {
          input1: '{"title":"Blog A","items":[{"title":"Post 1","id":"1"}]}',
          input2: '{"title":"Blog B","items":[{"title":"Post 2","id":"2"}]}',
        },
        outputKind: "variable",
        output:
          '{\n  "title": "Blog A + Blog B",\n  "mergedAt": "2026-01-15T12:00:00.000Z",\n  "totalEntries": 2,\n  "entries": [\n    {\n      "title": "Post 1",\n      "id": "1"\n    },\n    {\n      "title": "Post 2",\n      "id": "2"\n    }\n  ]\n}',
      },
    ],
  },
  inputSchema,
  outputSchema,
  execute,
});
