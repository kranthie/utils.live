import { expect, test } from "@playwright/test";
import { inputEditor } from "./input-editor";
import { chooseTheme, minimumContrast } from "./theme-helpers";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    navigator.sendBeacon = () => true;
  });
});

test("guide search, section links and code copy work on a small screen", async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/blog");
  const search = page.getByRole("searchbox", { name: "Search guides" });
  await search.fill("not-in-these-guides");
  await expect(page.getByText("No guides match this search.")).toBeVisible();
  await page.getByRole("button", { name: "All guides" }).click();
  await expect(search).toBeFocused();
  await search.fill("json validator");
  await expect(page.getByRole("article")).toHaveCount(1);
  await page.getByRole("link", { name: /^JSON Formatter/ }).click();
  const nav = page.getByRole("navigation", { name: "On this page" });
  await nav.locator("summary").click();
  await nav.getByRole("link", { name: "The JSON Data Types" }).click();
  await expect(page).toHaveURL(/#the-json-data-types$/);
  await expect(page.locator("#the-json-data-types")).toBeInViewport();
  const snippet = page.locator("main article .code-snippet").first();
  await snippet.getByRole("button", { name: "Copy to clipboard" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    (await snippet.locator("code").textContent())?.trimEnd()
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});

test("highlighted examples are copyable, follow both themes, and run with their options", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/json/path-query");
  await page.getByRole("link", { name: "Examples", exact: true }).click();
  const example = page.getByRole("tabpanel", { name: "Nested Property" });
  await expect(example.locator(".monaco-editor")).toHaveCount(0);
  await expect(example.locator("code .hljs-attr").first()).toBeVisible();
  const snippets = example.locator(".code-snippet");
  await expect(snippets).toHaveCount(3);
  const option = snippets.last();
  await option.getByRole("button", { name: "Copy to clipboard" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    JSON.stringify({ query: "user.address.city" }, null, 2)
  );
  for (const theme of ["Dark", "Light"] as const) {
    await chooseTheme(page, theme);
    expect(
      await minimumContrast(example.locator('code [class*="hljs-"]'))
    ).toBeGreaterThanOrEqual(4.5);
  }
  await example.getByRole("button", { name: "Load Example" }).click();
  await expect(page.locator("#workspace")).toBeInViewport();
  await expect(page.locator("#json-path-query")).toHaveValue(
    "user.address.city"
  );
  await expect(page.locator("#panel-output .view-lines")).toContainText(
    "Portland"
  );
});

test("a sample only replaces existing input and file metadata after confirmation", async ({
  page,
}) => {
  await page.goto("/en/tools/json/formatter");
  const input = page.locator("#panel-input");
  const src = '{"test":"draft"}';
  await expect(inputEditor(page)).toBeVisible();
  await input.locator("input[type=file]").setInputFiles({
    name: "draft.json",
    mimeType: "application/json",
    buffer: Buffer.from(src),
  });
  await expect(page.locator("#panel-output .view-lines")).toContainText(
    "draft"
  );
  const ask = page.getByRole("dialog", { name: "Replace current input?" });
  const sample = input.getByRole("button", { name: "Load sample data" });
  await sample.click();
  await ask.getByRole("button", { name: "Keep editing" }).click();
  await expect(input.getByTitle("draft.json")).toBeVisible();
  await expect(inputEditor(page).locator(".view-lines")).toHaveText(src);
  await sample.click();
  await ask.getByRole("button", { name: "Load Example" }).click();
  await expect(input.getByTitle("draft.json")).toHaveCount(0);
  await expect(page.locator("#panel-output .view-lines")).toContainText(
    "Alice"
  );
});

test("a single draft is protected even before the other comparison input is entered", async ({
  page,
}) => {
  await page.goto("/en/tools/text/diff");
  const lines = page.locator(".monaco-editor .view-lines").first();
  await lines.click();
  await page.keyboard.insertText("partial");
  await page.getByRole("button", { name: "Load Example" }).click();
  const dialog = page.getByRole("dialog", { name: "Replace current input?" });
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  await expect(lines).toContainText("partial");
});

test("trying a documented example leaves the developer's saved format settings intact", async ({
  page,
}) => {
  await page.goto("/en/tools/json/formatter");
  const indent = page.getByRole("combobox", { name: "Indent" });
  await indent.selectOption("4");
  await page.getByRole("button", { name: "Load Example" }).click();
  await expect(page.locator("#panel-output .view-lines")).toContainText(
    "Alice"
  );
  await expect(indent).toHaveValue("2");
  await page.reload();
  await expect(indent).toHaveValue("4");
  await expect(page.locator("#panel-output")).not.toContainText("Success");
});
