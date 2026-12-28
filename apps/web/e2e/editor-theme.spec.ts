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
  // Retokenization follows the canvas change. Verify actual SQL syntax
  // returned before measuring contrast, as plain text can also pass.
  await expect(tokens.filter({ hasText: /^SELECT$/ })).toHaveCSS(
    "color",
    "rgb(89, 66, 174)"
  );
  const canvas = inputEditor(page).locator(".monaco-editor-background").first();
  expect(await minimumContrast(tokens, "text", canvas)).toBeGreaterThanOrEqual(
    4.5
  );
  await chooseTheme(page, "Dark");
  await expect(tokens.filter({ hasText: /^SELECT$/ })).toHaveCSS(
    "color",
    "rgb(199, 182, 255)"
  );
  expect(await minimumContrast(tokens, "text", canvas)).toBeGreaterThanOrEqual(
    4.5
  );
  await chooseTheme(page, "Light");
  await page.goto("/en/tools/csv/stats");
  await lines.click();
  await page.keyboard.insertText("id,qty\n1,2\n3,4");
  const data = page.getByRole("tree", { name: "JSON structure" });
  await expect(data).toContainText("rowCount");
  const values = data
    .locator("span")
    .filter({ hasText: /^("rowCount":|2|\{4\})$/ });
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
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/en/tools/diagram/mermaid-renderer");
  const lines = inputEditor(page).locator(".view-lines");
  await lines.click();
  await page.keyboard.insertText(
    "graph TD\n A[Start] --> B{Ready}\n B -->|OK| C[Finish]"
  );
  const diagram = page.getByRole("img", { name: "Mermaid diagram" });
  const expectDiagramFits = async (): Promise<void> => {
    // Text nodes can be present but clipped by the SVG viewport.
    const fits = await diagram
      .locator("svg")
      .first()
      .evaluate((node) => {
        const svg = node as SVGSVGElement;
        const box = svg.getBBox();
        const view = svg.viewBox.baseVal;
        return (
          box.x >= view.x - 1 &&
          box.y >= view.y - 1 &&
          box.x + box.width <= view.x + view.width + 1 &&
          box.y + box.height <= view.y + view.height + 1
        );
      });
    expect(fits).toBe(true);
  };
  const label = diagram
    .locator("svg text")
    .filter({ hasText: "Start" })
    .first();
  await expect(label).toBeVisible();
  await expectDiagramFits();
  const viewport = page.getByRole("region", { name: "Diagram viewport" });
  const fitsViewport = async (): Promise<boolean> =>
    viewport.evaluate(
      (node) =>
        node.scrollHeight <= node.clientHeight + 1 &&
        node.scrollWidth <= node.clientWidth + 1
    );
  await expect.poll(fitsViewport).toBe(true);
  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect.poll(fitsViewport).toBe(false);
  await viewport.focus();
  await expect(viewport).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect
    .poll(() => viewport.evaluate((node) => node.scrollTop))
    .toBeGreaterThan(0);
  await page.getByRole("button", { name: "Fit", exact: true }).click();
  await expect.poll(fitsViewport).toBe(true);
  const fill = await label.evaluate((node) => getComputedStyle(node).fill);
  await chooseTheme(page, "Dark");
  await expect(label).toBeVisible();
  await expect(label).not.toHaveCSS("fill", fill);
  await expectDiagramFits();
  await expect(diagram.locator("foreignObject")).toHaveCount(0);
  await expect(
    diagram.locator("svg text").filter({ hasText: "Finish" }).first()
  ).toBeVisible();
});
