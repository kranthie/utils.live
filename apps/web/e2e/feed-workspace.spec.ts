import { readFile } from "node:fs/promises";
import { test, expect, type Page } from "./browser-test";
import { enableTextClipboard } from "./clipboard";
import { inputEditor } from "./input-editor";

async function download(page: Page): Promise<string> {
  const saving = page.waitForEvent("download");
  await page
    .locator("#panel-output")
    .getByRole("button", { name: "Download", exact: true })
    .click();
  return readFile(await (await saving).path(), "utf8");
}

test("the RSS reader, downloaded XML, validator, and parser share the same articles", async ({
  page,
  context,
}) => {
  await enableTextClipboard(context);
  await page.goto("/en/tools/feeds/rss-generator");
  await page
    .getByRole("button", { name: "Load sample data", exact: true })
    .click();
  const preview = page.getByRole("region", { name: "Feed preview" });
  await expect(preview.getByRole("heading")).toHaveText("Release notebook");
  await expect(preview.getByRole("listitem")).toHaveCount(2);
  await page.locator("#gen-items-0").click();
  await page.locator("#gen-items-0-title").fill("R&D <release>");
  await expect(preview).toContainText("R&D <release>");
  const filter = preview.getByRole("searchbox");
  await filter.fill("podcast");
  await expect(preview.getByRole("listitem")).toHaveCount(1);
  await preview
    .getByRole("button", { name: "Copy link for Inside the query planner" })
    .click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("https://news.example.com/planner");
  await preview
    .getByRole("button", { name: /^Inside the query planner/ })
    .click();
  await expect(preview.locator("pre")).toContainText("8731200");
  const xml = await download(page);
  expect(xml).toContain("R&amp;D &lt;release&gt;");
  expect(xml).toContain('type="audio/mpeg"');
  await page
    .locator("#panel-output")
    .getByRole("button", { name: "Source", exact: true })
    .click();
  await expect(page.locator("#panel-output .monaco-editor")).toBeVisible();
  expect(await download(page)).toEqual(xml);
  await page
    .locator("#panel-output")
    .getByRole("button", { name: "Preview", exact: true })
    .click();
  await preview.getByRole("button", { name: "Validate RSS" }).click();
  await expect(page).toHaveURL(/\/en\/tools\/feeds\/rss-validator$/);
  await expect(page.locator(".output-status-success")).toHaveText(
    "Valid input"
  );
  const report = JSON.parse(await download(page)) as unknown;
  expect(report).toMatchObject({
    valid: true,
    version: "2.0",
    stats: { itemCount: 2, hasEnclosures: true },
  });
  await page.getByRole("button", { name: "Parse this feed" }).click();
  await expect(page).toHaveURL(/\/en\/tools\/feeds\/rss-parser$/);
  await expect(preview).toContainText("R&D <release>");
  const published = JSON.parse(await download(page)) as unknown;
  expect(published).toMatchObject({
    title: "Release notebook",
    items: [{ title: "R&D <release>" }, { title: "Inside the query planner" }],
  });
  await page.getByRole("button", { name: "Explore this JSON" }).click();
  await expect(page).toHaveURL(/\/en\/tools\/json\/tree-viewer$/);
  await expect(page.locator("#panel-output")).toContainText("Release notebook");
});

test("a new Atom row opens for editing on a narrow screen and markup stays inert", async ({
  page,
}) => {
  await page.setViewportSize({ width: 340, height: 812 });
  const fetched: string[] = [];
  await page.route("https://feed-test.invalid/**", (route) => {
    fetched.push(route.request().url());
    return route.abort();
  });
  await page.goto("/en/tools/feeds/atom-generator");
  await page
    .getByRole("group", { name: "Entries", exact: true })
    .getByRole("button", { name: "Add Entries", exact: true })
    .click();
  const title = page.locator("#gen-entries-0-title");
  await expect(title).toBeVisible();
  await title.fill("Example post");
  await page
    .locator("#gen-entries-0-link")
    .fill("https://feed-test.invalid/post");
  await page
    .locator("#gen-entries-0-content")
    .fill('<img src="https://feed-test.invalid/pixel">Read this ]]> safely');
  const preview = page.getByRole("region", { name: "Feed preview" });
  await expect(preview).toContainText("Read this ]]> safely");
  await expect(preview.locator("img,iframe,a")).toHaveCount(0);
  await preview.getByRole("button", { name: "Parse this feed" }).click();
  await expect(page).toHaveURL(/\/en\/tools\/feeds\/atom-parser$/);
  await expect(preview).toContainText("Example post");
  expect(fetched).toEqual([]);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth)
  ).toBeLessThanOrEqual(340);
});

test("the RSS validator reports the broken source location without offering invalid XML to the parser", async ({
  page,
}) => {
  await page.goto("/en/tools/feeds/rss-validator");
  await expect(inputEditor(page)).toBeVisible();
  await page.locator("input[type=file]").setInputFiles({
    name: "feed.xml",
    mimeType: "application/xml",
    buffer: Buffer.from('<rss version="2.0">\n<channel>\n</oops>\n</rss>'),
  });
  const location = page.getByRole("button", {
    name: /Go to line \d+, column \d+/,
  });
  await expect(location).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Parse this feed" })
  ).toHaveCount(0);
  await location.click();
  await expect
    .poll(() =>
      page.evaluate(() => !!document.activeElement?.closest(".monaco-editor"))
    )
    .toBe(true);
});

for (const [name, article] of [
  ["json-feed-parser", "Hello world"],
  ["opml-parser", "Tech"],
  ["feed-merger", "Post 2"],
]) {
  test(
    name + " displays readable entries alongside the JSON source",
    async ({ page }) => {
      await page.goto("/en/tools/feeds/" + name);
      await page
        .getByRole("button", { name: "Load sample data", exact: true })
        .click();
      const preview = page.getByRole("region", { name: "Feed preview" });
      await expect(preview).toContainText(article!);
      await preview.getByRole("searchbox").fill("not in this feed");
      await expect(preview).toContainText("No entries to show");
      expect(JSON.parse(await download(page)) as unknown).toHaveProperty(
        "title"
      );
    }
  );
}
