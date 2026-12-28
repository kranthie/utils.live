import { expect, test } from "@playwright/test";
import { inputEditor } from "./input-editor";

test("color channels, CSS input, text view and per-format copy stay synchronized", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/color/color-picker");
  const field = page.getByRole("textbox", { name: "Color", exact: true });
  await field.fill("rgb(10 20 30)");
  const preview = page.locator(".color-preview");
  await expect(preview).toContainText("#0A141E");
  await page.getByRole("slider", { name: "Red" }).press("ArrowUp");
  await expect(field).toHaveValue("#0B141E");
  await preview
    .getByRole("button", { name: "Copy RGB rgb(11, 20, 30)" })
    .click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("rgb(11, 20, 30)");
  await page.getByRole("button", { name: "Text", exact: true }).click();
  await expect(inputEditor(page).locator(".view-lines")).toContainText(
    "#0B141E"
  );
  await page.getByRole("button", { name: "Color", exact: true }).click();
  await expect(field).toHaveValue("#0B141E");
  await field.fill("rgb(-1, 13, 33)");
  await expect(page.locator(".output-status-error")).toBeVisible();
  await expect(preview).toHaveCount(0);
  await expect(field).toHaveValue("rgb(-1, 13, 33)");
});

test("contrast swaps preserve both fields and evaluate the unrounded ratio", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 690 });
  await page.goto("/en/tools/color/contrast-checker");
  await page.getByRole("button", { name: "Load sample data" }).click();
  const preview = page.locator(".color-preview");
  await expect(preview).toContainText("21.00:1");
  const front = page.getByLabel("Foreground", { exact: true });
  const back = page.getByLabel("Background", { exact: true });
  await front.fill("#777");
  await expect(preview).toContainText("4.48:1");
  const table = preview.getByRole("table", { name: /WCAG/ });
  await expect(
    table
      .getByRole("row", { name: /Normal text/ })
      .getByRole("cell")
      .first()
  ).toContainText("Fail");
  await expect(
    table
      .getByRole("row", { name: /Large text/ })
      .getByRole("cell")
      .first()
  ).toContainText("Pass");
  await page.getByRole("button", { name: "Swap colors" }).click();
  await expect(front).toHaveValue("#FFFFFF");
  await expect(back).toHaveValue("#777");
  await page
    .locator(".result-panel")
    .getByRole("button", { name: "Report" })
    .click();
  await expect(page.locator(".result-panel .view-lines")).toContainText(
    "Foreground: #FFFFFF",
    { useInnerText: true }
  );
  await expect(page.locator(".result-panel .view-lines")).toContainText(
    "Background: #777777",
    { useInnerText: true }
  );
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(320);
});

test("gradient stops produce usable CSS on a narrow screen", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 375, height: 740 });
  await page.goto("/en/tools/color/gradient-generator");
  await page.getByRole("button", { name: "Load sample data" }).click();
  const preview = page.locator(".color-preview");
  await expect(preview.locator(".color-value")).toHaveCount(5);
  await expect(preview.locator(".color-band")).toHaveCSS(
    "background-image",
    /linear-gradient/
  );
  await preview.getByRole("button", { name: "Copy gradient" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toMatch(/^linear-gradient\(to right, #FF6B35, .*#7B2FBE\)$/);
  await preview.getByRole("button", { name: "Copy CSS variables" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toMatch(
      /^:root \{\n {2}--color-1: #FF6B35;[\s\S]+--color-5: #7B2FBE;\n\}$/
    );
  expect(await preview.evaluate((e) => e.scrollWidth - e.clientWidth)).toBe(0);
});

test("a palette renders visible, separately copyable swatches and a complete report", async ({
  page,
}) => {
  await page.goto("/en/tools/color/triadic-colors");
  await page.getByRole("button", { name: "Load sample data" }).click();
  await expect(page.locator(".color-band span")).toHaveCount(3);
  const preview = page.locator(".color-preview");
  await expect(
    preview.getByRole("button", { name: "Copy #FF0000" })
  ).toBeVisible();
  await expect(
    preview.getByRole("button", { name: "Copy #00FF00" })
  ).toBeVisible();
  await expect(
    preview.getByRole("button", { name: "Copy #0000FF" })
  ).toBeVisible();
  await page
    .locator(".result-panel")
    .getByRole("button", { name: "Report" })
    .click();
  await expect(page.locator(".result-panel .view-lines")).toContainText(
    "#0000FF"
  );
});
