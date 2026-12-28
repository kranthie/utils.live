import { describe, expect, it } from "vitest";
import { executeTool } from "../../../src/core/executor";
import {
  feedMerger,
  atomGenerator,
  atomParser,
  rssGenerator,
  rssParser,
  rssValidator,
} from "../../../src/tools/feeds";

async function run(
  tool: typeof rssValidator,
  input: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const result = await executeTool(tool, input);
  if (!result.success) throw new Error(result.error.message);
  return result.data as Record<string, unknown>;
}

async function validate(input: string): Promise<Record<string, unknown>> {
  return run(rssValidator, { input });
}

describe("RSS channel and article metadata", () => {
  const channel =
    "<channel><title>R&amp;D</title><link>https://example.test</link><description>Notes</description></channel>";
  it("reads the root version independently of declarations, namespaces and other attributes", async () => {
    const result = await validate(
      "<?xml version='1.0'?><!-- <rss version='0.9'> --><rss data-version='9' version = '2.0'>" +
        channel +
        "</rss>"
    );
    expect(result).toMatchObject({
      valid: true,
      version: "2.0",
      stats: { itemCount: 0 },
    });
    expect(
      (await validate('<?xml version="1.0"?><rss>' + channel + "</rss>")).errors
    ).toContain("Missing version attribute on <rss> element");
  });
  it.each([
    "<feed>" + channel + "</feed>",
    "<rss version='2.0'>" + channel + channel + "</rss>",
    "<rss version='2.0'>" + channel,
    "<rss version='2.0'/>",
    "<rss version='2.0'>" + channel + "</rss><rss/>",
  ])(
    "rejects a missing, repeated or malformed root or channel",
    async (xml) => {
      expect((await validate(xml)).valid).toBe(false);
    }
  );
  it("never borrows channel fields from an item or treats CDATA as markup", async () => {
    const input =
      '<rss version="2.0"><channel><item><title>Story</title><link>https://example.test</link><description><![CDATA[<item><enclosure/><category>X</category></item>]]></description><pubDate>Mon, 06 Jan 2025 12:00:00 GMT</pubDate></item><item/></channel></rss>';
    const report = await validate(input);
    expect(report).toMatchObject({
      valid: false,
      stats: { itemCount: 2, hasCategories: false, hasEnclosures: false },
    });
    expect(report.errors).toEqual([
      "Missing required <title> in <channel>",
      "Missing required <link> in <channel>",
      "Missing required <description> in <channel>",
      "Item 2 must have at least a title or description",
    ]);
    const json = JSON.parse(
      String((await run(rssParser, { input })).output)
    ) as Record<string, unknown>;
    expect(json).toMatchObject({
      title: "",
      link: "",
      description: "",
      itemCount: 2,
    });
    expect(json).not.toHaveProperty("pubDate");
  });
  it("round trips article rows, CDATA, numeric identifiers and enclosures", async () => {
    const item = {
      title: "Fish & chips",
      author: "Publisher",
      description: "A & B ]]> <item> 2",
      guid: "000123",
      category: "Cooking",
      enclosure: {
        length: 5412,
        type: "audio/mpeg",
        url: "https://example.test/track?a=1&b=2",
      },
    };
    const generated = await run(rssGenerator, {
      link: "https://example.test/",
      title: "Food & drink",
      items: [item],
    });
    const input = String(generated.output);
    expect(input).toContain('href="https://example.test/feed.xml"');
    expect(await validate(input)).toMatchObject({
      valid: true,
      version: "2.0",
      stats: { itemCount: 1, hasEnclosures: true, hasCategories: true },
    });
    const parsed = await run(rssParser, { input });
    expect(JSON.parse(String(parsed.output)) as unknown).toMatchObject({
      title: "Food & drink",
      items: [{ ...item, enclosure: { ...item.enclosure, length: "5412" } }],
    });
  });
  it("reports the line and column of malformed XML", async () => {
    const { errors, line, column } = await validate(
      '<rss version="2.0">\n<channel>\n</wrong>\n</rss>'
    );
    expect(line).toBeGreaterThan(0);
    expect(column).toBeGreaterThan(0);
    expect(errors).toContainEqual(
      expect.stringMatching(/line \d+, column \d+/)
    );
  });
});
describe("Atom feed round trips", () => {
  it("keeps feed and entry metadata independent and prefers alternate links", async () => {
    const input =
      '<feed><title>&#x41; &amp; B</title><link href="feed.atom" rel="self"/><link rel="alternate" href="https://example.test"/><entry><title>News</title><id>0004</id><author><name>Guest</name></author><updated>2025-02-04T12:00:00Z</updated><category term="A &amp; B"/><content type="xhtml"><div><p>Notes</p></div></content></entry></feed>';
    const parsed = JSON.parse(
      String((await run(atomParser, { input })).output)
    ) as Record<string, unknown>;
    expect(parsed).toMatchObject({
      title: "A & B",
      id: "",
      updated: "",
      link: "https://example.test",
      entries: [
        {
          id: "0004",
          author: { name: "Guest" },
          categories: ["A & B"],
          content: "<div><p>Notes</p></div>",
        },
      ],
    });
    expect(parsed).not.toHaveProperty("author");
  });
  it("keeps an explicit ID when the entry only has content", async () => {
    const article = {
      title: "Notes",
      id: "urn:post:123",
      content: "<p>A & B ]]> C</p>",
    };
    const input = String(
      (await run(atomGenerator, { entries: [article] })).output
    );
    const parsed = await run(atomParser, { input });
    expect(JSON.parse(String(parsed.output)) as unknown).toMatchObject({
      entries: [article],
    });
  });
});
for (const [tool, key] of [
  [rssGenerator, "items"],
  [atomGenerator, "entries"],
] as const) {
  it("accepts legacy JSON and reports errors for invalid " + key, async () => {
    const json = JSON.stringify([
      { title: "Story", link: "https://example.test/post" },
    ]);
    expect((await run(tool, { [key]: json })).output).toContain(
      "<title>Story</title>"
    );
    for (const invalid of ["not json", {}, [null], [{}]]) {
      expect((await executeTool(tool, { [key]: invalid })).success).toBe(false);
    }
  });
}

it("merges JSON Feed and Atom without discarding entries that have empty identifiers or shared titles", async () => {
  const older = {
    id: "",
    link: "",
    title: "Status",
    summary: "First status",
    updated: "2020-04-01T00:00:00Z",
  };
  const latest = {
    id: "",
    url: "https://example.test/now",
    title: "Status",
    date_published: "2025-04-01T00:00:00Z",
  };
  const reply = { title: "Status", summary: "Reply" };
  const merged = await run(feedMerger, {
    input1: JSON.stringify({ entries: [older, reply] }),
    input2: JSON.stringify({ items: [latest, latest, reply] }),
  });
  expect(JSON.parse(String(merged.output)) as unknown).toMatchObject({
    totalEntries: 3,
    entries: [latest, older, reply],
  });
});
it("identifies the malformed feed instead of silently showing a partial result", async () => {
  await expect(
    run(feedMerger, { input1: '{"items":[]}', input2: '{"items":[null]}' })
  ).rejects.toThrow("second feed");
});
