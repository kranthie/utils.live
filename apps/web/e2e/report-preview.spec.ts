import { readFile } from "node:fs/promises";
import { test, expect } from "@playwright/test";

test.use({ viewport: { width: 320, height: 780 } });

test("a structured report exposes a single searchable tree and the same complete file", async ({
  page,
  context,
  browserName,
}) => {
  if (browserName === "chromium")
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/csv/stats");
  await page.getByRole("button", { name: "Load sample data" }).click();
  const out = page.locator("#panel-output");
  const tree = out.getByRole("tree");
  await expect(tree).toHaveCount(1);
  await expect(tree.getByRole("treeitem").first()).toHaveAttribute(
    "aria-selected",
    "true"
  );
  const full = out.getByRole("button", { name: "Inspect full value" });
  await full.click();
  const text = await out.locator("pre:visible").first().textContent();
  const value: unknown = JSON.parse(text!);
  expect(value).toMatchObject({ rowCount: 4, columnCount: 3 });
  await out.getByRole("searchbox").fill("rowCount");
  await expect(tree.getByRole("treeitem", { selected: true })).toContainText(
    "rowCount"
  );
  await expect(full).toHaveAttribute("aria-expanded", "false");
  await expect(out.getByText("/rowCount", { exact: true })).toBeVisible();
  if (browserName === "chromium") {
    await out.getByRole("button", { name: "Copy JSON Pointer" }).click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toBe("/rowCount");
    await out.getByRole("button", { name: "Copy value", exact: true }).click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toBe("4");
  }
  await out.getByRole("button", { name: "Source", exact: true }).click();
  await expect(out.locator(".view-lines")).toContainText("columnCount");
  const download = page.waitForEvent("download");
  await out.getByRole("button", { name: "Download", exact: true }).click();
  expect(
    JSON.parse(await readFile(await (await download).path(), "utf8"))
  ).toEqual(value);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});

test("long JSON strings can be inspected without truncation or leaving the tree", async ({
  page,
}) => {
  await page.goto("/en/tools/json/tree-viewer");
  const raw = "exact 🌱 ".repeat(150);
  await page.locator("#panel-input input[type=file]").setInputFiles({
    name: "fixture.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify({ payload: raw })),
  });
  const out = page.locator("#panel-output");
  const tree = out.getByRole("tree");
  await tree.press("ArrowDown");
  const button = out.getByRole("button", { name: "Inspect full value" });
  await button.press("Enter");
  const block = out.locator("pre:visible").first();
  await expect(block).toBeVisible();
  expect(await block.textContent()).toBe(JSON.stringify(raw));
  await button.press("Space");
  await expect(block).toBeHidden();
  await expect(tree.getByRole("treeitem", { selected: true })).toContainText(
    "payload"
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});

test("Markdown tasks, tables and code are labelled and image URLs stay local", async ({
  page,
}) => {
  const requests: string[] = [];
  await page.route("**/diagram-do-not-request.png", (r) => {
    requests.push(r.request().url());
    return r.abort();
  });
  await page.goto("/en/tools/markdown/formatter");
  const source = [
    "## Release",
    "",
    "- [ ] Verify **build**",
    "- [x] Review change",
    "",
    "![chart](/diagram-do-not-request.png)",
    "",
    "| Key | Value |",
    "|---|---|",
    "| build | 7 |",
    "",
    "~~~js",
    "const longExample = 'mock value for a line with horizontal scrolling';",
    "~~~",
  ].join("\n");
  await page.locator("#panel-input input[type=file]").setInputFiles({
    name: "guide.md",
    mimeType: "text/markdown",
    buffer: Buffer.from(source),
  });
  const preview = page.getByRole("region", { name: "Markdown Preview" });
  await expect(
    preview.getByRole("checkbox", { name: "Verify build" })
  ).not.toBeChecked();
  await expect(
    preview.getByRole("checkbox", { name: "Review change" })
  ).toBeChecked();
  await expect(preview.locator(".task-list-item").first()).toHaveCSS(
    "list-style-type",
    "none"
  );
  await expect(preview).toContainText("chart · Image not loaded");
  await expect(preview.getByRole("img")).toHaveCount(0);
  await preview.focus();
  await expect(preview).toBeFocused();
  const table = preview.getByRole("group", { name: "Markdown table" });
  await table.focus();
  await expect(table).toBeFocused();
  const code = preview.locator("pre");
  await code.focus();
  await expect(code).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect
    .poll(() => code.evaluate((n) => n.scrollLeft))
    .toBeGreaterThan(0);
  await page
    .locator("#panel-output")
    .getByRole("button", { name: "Source", exact: true })
    .click();
  await expect(page.locator("#panel-output .view-lines")).toContainText(
    "diagram-do-not-request.png"
  );
  expect(requests).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});
