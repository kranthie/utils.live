import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { inputEditor } from "./input-editor";

async function fileText(page: Page, ext: string): Promise<string> {
  const saving = page.waitForEvent("download");
  await page
    .locator(".result-panel")
    .getByRole("button", { name: "Download", exact: true })
    .click();
  const file = await saving;
  expect(file.suggestedFilename().endsWith(ext)).toBe(true);
  return readFile(await file.path(), "utf8");
}

test("a Markdown conversion previews its actual HTML and keeps that HTML on copy and export", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/markdown/to-html");
  await page.getByRole("button", { name: "Load sample data" }).click();
  const preview = page.frameLocator('iframe[title="HTML Preview"]');
  await expect(preview.getByRole("heading", { level: 1 })).toHaveText(
    "Hello World"
  );
  const output = page.locator(".result-panel");
  await output.getByRole("button", { name: "Source", exact: true }).click();
  await expect(output.locator(".view-lines")).toContainText(
    "<h1>Hello World</h1>"
  );
  await output.locator(".editor-copy-output").click();
  const text = await fileText(page, ".html");
  expect(text).toMatch(/^<h1>Hello World<\/h1>/);
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(text);
  await output.getByRole("button", { name: "Preview", exact: true }).click();
  await expect(preview.getByRole("heading")).toHaveText("Hello World");
});

test("a phone preview fits a whole SVG and keeps the draft through expand, back and source view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 650 });
  await page.goto("/en/tools/diagram/wifi-qr-code");
  await page.locator("#field-ssid").fill("Sample-network");
  const output = page.locator(".result-panel");
  const frame = page.frameLocator('iframe[title="HTML Preview"]');
  const svg = frame.locator("svg");
  await expect(svg).toBeVisible();
  const fits = (): Promise<boolean> =>
    svg.evaluate((e) => {
      const r = e.getBoundingClientRect();
      return (
        r.top >= 0 &&
        r.left >= 0 &&
        r.bottom <= innerHeight + 1 &&
        r.right <= innerWidth + 1
      );
    });
  await expect.poll(fits).toBe(true);
  const expand = output.getByRole("button", { name: "Expand result" });
  await expand.click();
  await expect(output).toHaveAttribute("aria-modal", "true");
  await expect.poll(fits).toBe(true);
  await page.goBack();
  await expect(expand).toBeFocused();
  await expect(page.locator("#field-ssid")).toHaveValue("Sample-network");
  await output.getByRole("button", { name: "Source", exact: true }).click();
  await expect(output.locator(".view-lines")).toContainText("<svg");
  expect(await fileText(page, ".svg")).toMatch(/^<svg/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});

test("TOML, CSV and multiline JSON have language-aware editors without modifying source text", async ({
  page,
}) => {
  for (const [tool, language] of [
    ["toml/formatter", "toml"],
    ["csv/formatter", "csv"],
    ["data/ndjson-parser", "ndjson"],
  ]) {
    await page.goto("/en/tools/" + tool);
    const editor = inputEditor(page);
    await expect(editor).toBeVisible();
    await page.getByRole("button", { name: "Load sample data" }).click();
    await expect(
      page.locator(".editor-wrapper").first().locator("[data-mode-id]").first()
    ).toHaveAttribute("data-mode-id", language!);
    await expect
      .poll(() =>
        editor
          .locator(".view-line span[class^=mtk]")
          .evaluateAll(
            (spans) =>
              new Set(spans.map((span) => getComputedStyle(span).color)).size
          )
      )
      .toBeGreaterThan(1);
    await expect(page.locator(".output-status-success")).toBeVisible();
  }
});

test("cURL Builder switches the actual exported command between single and multiple lines", async ({
  page,
}) => {
  await page.goto("/en/tools/network/curl-builder");
  await page.getByRole("button", { name: "Load sample data" }).click();
  const multi = await fileText(page, ".sh");
  expect(multi).toMatch(/^curl \\\n/);
  await page.getByRole("button", { name: "Single line", exact: true }).click();
  const line = await fileText(page, ".sh");
  expect(line).not.toContain("\n");
  expect(line).toBe(multi.replace(/\s*\\\n\s*/g, " "));
});

test("formatted Markdown has highlighted, copyable code in both themes", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/en/tools/markdown/formatter");
  const editor = inputEditor(page);
  await editor.locator(".view-lines").click();
  await page.evaluate(() =>
    navigator.clipboard.writeText("~~~js\nconst count = 42;\n~~~")
  );
  await page.keyboard.press("ControlOrMeta+v");
  const preview = page.locator(".output-markdown");
  const token = preview.locator(".hljs-keyword").first();
  await expect(token).toHaveText("const");
  const before = await token.evaluate((n) => getComputedStyle(n).color);
  await page.getByRole("button", { name: "Toggle theme" }).first().click();
  const dark = page.getByRole("menuitem", { name: "Dark", exact: true });
  await dark.click();
  await expect(token).not.toHaveCSS("color", before);
  await preview.getByRole("button").first().click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toMatch(/^const count = 42;\s*$/);
});

test("plain fragments and analyses use honest file extensions", async ({
  page,
}) => {
  for (const [slug, suffix, part] of [
    ["json/escape", ".txt", 'He said \\"hello\\"'],
    ["code/package-json-validator", ".md", "# package.json Validation"],
    ["css/css-to-scss", ".scss", "{"],
    ["sql/dsn-parser", ".json", "{"],
  ] as const) {
    await page.goto("/en/tools/" + slug);
    await page.getByRole("button", { name: "Load sample data" }).click();
    await expect(page.locator(".output-status-success")).toBeVisible();
    const data = await fileText(page, suffix);
    expect(data).toContain(part);
    if (suffix === ".json") expect(typeof JSON.parse(data)).toBe("object");
  }
});

test("database config switches the syntax and actual download as a pair", async ({
  page,
}) => {
  await page.goto("/en/tools/sql/database-url-converter");
  const source = inputEditor(page).locator(".view-lines");
  await source.click();
  await page.keyboard.insertText(
    "postgresql://demo:test%22x@localhost:5432/001"
  );
  const output = page.locator("#panel-output");
  const format = page.getByRole("combobox", {
    name: "Target Format",
    exact: true,
  });
  await expect(output.locator(".view-lines")).toContainText("DB_NAME=001");
  expect(await fileText(page, ".env")).toContain("DB_HOST=localhost");
  for (const [name, syntax, suffix] of [
    ["typeorm", "json", ".json"],
    ["yaml", "yaml", ".yaml"],
    ["django", "python", ".py"],
  ] as const) {
    await format.click();
    await page.getByRole("option", { name, exact: true }).click();
    await expect(output.locator("[data-mode-id]").first()).toHaveAttribute(
      "data-mode-id",
      syntax
    );
    const data = await fileText(page, suffix);
    if (syntax === "json")
      expect(JSON.parse(data)).toMatchObject({
        database: "001",
        password: 'test"x',
      });
    else expect(data).toContain("001");
  }
});

test("a generator choice also updates the downloadable configuration", async ({
  page,
}) => {
  await page.goto("/en/tools/code/prettier-config-generator");
  await page.getByRole("button", { name: "Load sample data" }).click();
  const format = page.getByRole("combobox", { name: "Format", exact: true });
  await format.click();
  await page.getByRole("option", { name: "yaml", exact: true }).click();
  await page.getByRole("button", { name: /^Generate/ }).click();
  const out = page.locator(".result-panel");
  await expect(out.locator("[data-mode-id]").first()).toHaveAttribute(
    "data-mode-id",
    "yaml"
  );
  expect(await fileText(page, ".yaml")).toContain("printWidth:");
  await format.click();
  await page.getByRole("option", { name: "js", exact: true }).click();
  await page.getByRole("button", { name: /^Generate/ }).click();
  await expect(out.locator("[data-mode-id]").first()).toHaveAttribute(
    "data-mode-id",
    "javascript"
  );
  expect(await fileText(page, ".js")).toContain("module.exports");
});
