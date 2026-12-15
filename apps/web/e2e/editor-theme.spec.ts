import { expect, test } from "@playwright/test";
import { inputEditor } from "./input-editor";
import { chooseTheme, minimumContrast } from "./theme-helpers";

test("editor theme keeps SQL syntax and structured results readable across site theme changes", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/en/tools/sql/formatter");
  const lines = inputEditor(page).locator(".view-lines");
  await lines.click();
  await page.keyboard.insertText("SELECT 'sample', COUNT(*) FROM records");
  await expect(page.locator("#panel-output .view-lines")).toContainText(
    "COUNT"
  );
  await chooseTheme(page, "Light");
  await expect(inputEditor(page)).toHaveClass(/(?:^|\s)vs(?:\s|$)/);
  const tokens = lines.locator(".view-line span > span");
  const canvas = inputEditor(page).locator(".monaco-editor-background").first();
  expect(await minimumContrast(tokens, "text", canvas)).toBeGreaterThanOrEqual(
    4.5
  );
  await page.goto("/en/tools/csv/stats");
  await lines.click();
  await page.keyboard.insertText("id,qty\n1,2\n3,4");
  const data = page.getByRole("tree", { name: "JSON tree viewer" });
  await expect(data).toContainText("rowCount");
  const values = data.locator("span").filter({ hasText: /^("id"|2|\{)$/ });
  expect(await minimumContrast(values)).toBeGreaterThanOrEqual(4.5);
  await chooseTheme(page, "Dark");
  expect(await minimumContrast(values)).toBeGreaterThanOrEqual(4.5);
  await expect(data).toContainText("rowCount");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});

test("editor theme keeps Mermaid labels visible and changes contrast without losing the diagram", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/en/tools/diagram/mermaid-renderer");
  const lines = inputEditor(page).locator(".view-lines");
  await lines.click();
  await page.keyboard.insertText("graph TD\n A[Start] -->|OK| B[Finish]");
  const diagram = page.getByRole("img", { name: "Mermaid diagram" });
  const label = diagram
    .locator("svg text")
    .filter({ hasText: "Start" })
    .first();
  await expect(label).toBeVisible();
  const fill = await label.evaluate((node) => getComputedStyle(node).fill);
  await chooseTheme(page, "Dark");
  await expect(label).toBeVisible();
  await expect(label).not.toHaveCSS("fill", fill);
  await expect(diagram.locator("foreignObject")).toHaveCount(0);
  await expect(
    diagram.locator("svg text").filter({ hasText: "Finish" }).first()
  ).toBeVisible();
});
