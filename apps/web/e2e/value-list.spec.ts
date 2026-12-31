import { readFile } from "node:fs/promises";
import { test, expect, type Page } from "./browser-test";
import { isolateClipboard } from "./clipboard";
import { inputEditor, selectEditorText } from "./input-editor";

async function insert(page: Page, text: string): Promise<void> {
  await inputEditor(page).locator(".view-lines").click();
  await selectEditorText(page);
  await page.keyboard.insertText(text);
}
async function save(page: Page, extension: string): Promise<string> {
  const pending = page.waitForEvent("download");
  await page
    .locator("#panel-output")
    .getByRole("button", { name: "Download", exact: true })
    .click();
  const file = await pending;
  expect(file.suggestedFilename().endsWith(extension)).toBe(true);
  return readFile(await file.path(), "utf8");
}
test("values stay local, filter by label, and download separately from the original Markdown report", async ({
  page,
  context,
}) => {
  const requests: string[] = [];
  await isolateClipboard(context);
  await page.route("https://example.invalid/**", (route) => {
    requests.push(route.request().url());
    return route.abort();
  });
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/en/tools/markdown/image-extractor");
  const a = "https://example.invalid/A.png";
  const b = "https://example.invalid/a.png";
  await expect(inputEditor(page)).toBeVisible();
  const markdown = [
    "![chart](" + a + ")",
    "![plot](" + b + ")",
    "![second chart](" + a + ")",
  ].join("\n");
  await page
    .locator("#panel-input input[type=file]")
    .first()
    .setInputFiles({
      name: "screens.md",
      mimeType: "text/markdown",
      buffer: Buffer.from(markdown),
    });
  const list = page.getByRole("region", { name: "Extracted values" });
  const rows = list.getByRole("listitem");
  await expect(rows).toHaveCount(3);
  await list.getByLabel("Unique only").check();
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(1)).toContainText(b);
  await list.getByRole("button", { name: "Copy value 2" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(b);
  const search = list.getByRole("searchbox");
  await search.fill("CHART");
  await expect(rows).toHaveCount(1);
  expect(await save(page, ".txt")).toBe(a);
  await page.getByRole("button", { name: "Report", exact: true }).click();
  expect(JSON.parse(await save(page, ".json"))).toMatchObject({ count: 3 });
  await page.getByRole("button", { name: "List", exact: true }).click();
  await expect(search).toHaveValue("CHART");
  await search.fill("absent");
  await expect(list.getByText("No matching values")).toBeVisible();
  await expect(page.locator("#panel-output .editor-copy-output")).toHaveCount(
    0
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
  expect(requests).toEqual([]);
});
test("paging limits rows on screen and keeps all matching values for export", async ({
  page,
  context,
}) => {
  await isolateClipboard(context);
  await page.goto("/en/tools/text/email-extractor");
  const emails = Array.from(
    { length: 57 },
    (_, i) => "dev" + i + "@example.org"
  );
  await insert(page, emails.join(" "));
  const list = page.getByRole("region", { name: "Extracted values" });
  const rows = list.getByRole("listitem");
  await expect(rows).toHaveCount(25);
  await list.getByRole("button", { name: "Next" }).click();
  await expect(rows.first()).toContainText(emails[25]!);
  await page.locator("#panel-output .editor-copy-output").click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(emails.join("\n"));
  await list.getByRole("searchbox").fill("dev2");
  await expect(rows).toHaveCount(11);
  expect(await save(page, ".txt")).toBe(
    emails.filter((e) => e.startsWith("dev2")).join("\n")
  );
  await insert(page, "empty");
  await expect(list.getByText("No matching values")).toBeVisible();
  await expect(page.locator("#panel-output .editor-copy-output")).toHaveCount(
    0
  );
});
