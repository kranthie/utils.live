import { readFile } from "node:fs/promises";
import { test, expect, type Page } from "./browser-test";
import { inputEditor } from "./input-editor";

async function result(page: Page): Promise<{ name: string; text: string }> {
  const pending = page.waitForEvent("download");
  await page
    .locator("#panel-output")
    .getByRole("button", { name: "Download", exact: true })
    .click();
  const file = await pending;
  return {
    name: file.suggestedFilename(),
    text: await readFile(await file.path(), "utf8"),
  };
}

test("NDJSON identifies bad rows before and after opting into a partial export", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/en/tools/data/ndjson-parser");
  await expect(inputEditor(page)).toBeVisible();
  await page.locator("#panel-input input[type=file]").setInputFiles({
    name: "events.ndjson",
    mimeType: "application/x-ndjson",
    buffer: Buffer.from('{"id":9007199254740993}\ninvalid\n{"city":"Zürich"}'),
  });
  const out = page.locator("#panel-output");
  const jump = page.getByRole("button", { name: /Go to line 2, column/ });
  await expect(jump).toBeVisible();
  await expect(out.locator(".editor-copy-output")).toHaveCount(0);
  const skip = page.locator("#option-skipInvalid");
  if (!(await skip.isVisible()))
    await page.getByRole("button", { name: /Tool Options|^Options/i }).click();
  await skip.click();
  await page.keyboard.press("Escape");
  await expect(out).toContainText("2 rows kept");
  await expect(out).toContainText("Skipped one invalid row");
  const saved = await result(page);
  expect(saved.name).toMatch(/\.json$/);
  expect(saved.text).toContain("9007199254740993");
  expect(saved.text).toContain("Zürich");
  expect(saved.text).not.toContain("invalid");
  await page.getByRole("button", { name: "Explore this JSON" }).click();
  await expect(page).toHaveURL(/json\/tree-viewer$/);
  await expect(page.locator("#panel-output")).toContainText("9007199254740993");
  await page.goBack();
  await expect(out).toContainText("Skipped one invalid row");
  await jump.click();
  await page.keyboard.press("Home");
  await page.keyboard.press("Shift+End");
  await page.keyboard.insertText("false");
  await expect(out).toContainText("3 rows kept");
  await expect(out).not.toContainText("Skipped");
  await expect(jump).toHaveCount(0);
  expect((await result(page)).text).toContain("false");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375
  );
});

test("minification counts the exported UTF-8 bytes and clears the comparison for invalid input", async ({
  page,
}) => {
  await page.goto("/en/tools/json/minify");
  const editor = inputEditor(page).locator(".view-lines");
  await editor.click();
  const original = '{ "name": "猫" }';
  await page.keyboard.insertText(original);
  const out = page.locator("#panel-output");
  const saved = await result(page);
  expect(saved.text).toBe('{"name":"猫"}');
  const bytes = out
    .locator("div")
    .filter({ has: page.getByText("UTF-8", { exact: true }) })
    .last();
  await expect(bytes).toContainText(Buffer.byteLength(original) + " B");
  await expect(bytes).toContainText(Buffer.byteLength(saved.text) + " B");
  await editor.click();
  await page.keyboard.press("Home");
  await page.keyboard.insertText("?");
  await expect(out.locator(".editor-copy-output")).toHaveCount(0);
  await expect(bytes).toHaveCount(0);
});

test("the migration sample downloads a forward script with no active rollback", async ({
  page,
}) => {
  await page.goto("/en/tools/sql/migration-generator");
  await page
    .getByRole("button", { name: "Load Example", exact: true })
    .first()
    .click();
  const script = await result(page);
  expect(script.name).toMatch(/\.sql$/);
  expect(script.text).toContain("ALTER TABLE users ADD COLUMN email");
  expect(script.text).not.toContain("DROP COLUMN");
});

test("a shared dotenv template clears values and uses the example suffix", async ({
  page,
}) => {
  await page.goto("/en/tools/code/env-generator");
  await page
    .getByRole("button", { name: "Load Example", exact: true })
    .first()
    .click();
  const normal = await result(page);
  expect(normal.name).toMatch(/\.env$/);
  expect(normal.text).toContain("DB_HOST=localhost");
  await page.getByRole("switch", { name: "Keys Only" }).click();
  await page.getByRole("button", { name: /^Generate/ }).click();
  const sample = await result(page);
  expect(sample.name).toMatch(/\.env\.example$/);
  expect(sample.text).toContain("DB_HOST=");
  expect(sample.text).not.toMatch(/^[^#\n][^=\n]*=.+$/m);
});

test("a masked dotenv export keeps keys and warnings without echoing values", async ({
  page,
}) => {
  await page.goto("/en/tools/code/env-parser");
  await inputEditor(page).waitFor({ state: "visible" });
  await page.getByRole("switch", { name: "Mask Values" }).click();
  await page.locator("#panel-input input[type=file]").setInputFiles({
    name: "development.env",
    mimeType: "text/plain",
    buffer: Buffer.from("DB_NAME=exampleDb\nDB_NAME=secondName\nEMPTY="),
  });
  await expect(page.locator("#panel-output")).toContainText("[hidden]");
  const report = await result(page);
  expect(report.text).not.toMatch(/exampleDb|secondName/);
  expect(JSON.parse(report.text)).toMatchObject({
    variables: { DB_NAME: "[hidden]", EMPTY: "" },
    warnings: [expect.stringContaining("Duplicate key DB_NAME")],
  });
});
