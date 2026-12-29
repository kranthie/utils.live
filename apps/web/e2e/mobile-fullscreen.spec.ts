import { readFile } from "node:fs/promises";
import { expect, test } from "./browser-test";
import { inputEditor } from "./input-editor";

test.describe("mobile full-screen editor", () => {
  test.use({
    viewport: { width: 375, height: 812 },
    isMobile: true,
    hasTouch: true,
  });

  test("opens only on request and exports the entire uploaded file", async ({
    page,
  }) => {
    await page.goto("/en/tools/json/formatter");
    const input = page.getByRole("region", { name: "Input", exact: true });
    const output = page.getByRole("region", { name: "Output", exact: true });
    const dialog = page.getByRole("dialog", { name: "Input" });
    const editor = inputEditor(page);
    await expect(editor).toBeVisible();

    const rows = Array.from({ length: 500 }, (_, id) => ({
      id,
      name: "row-" + id,
    }));
    const name = "monthly-export-".repeat(5) + "data.json";
    await input.locator('input[type="file"]').setInputFiles({
      name,
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(rows, null, 2)),
    });
    await expect(output.locator(".output-status-success")).toBeVisible();
    await expect(dialog).toHaveCount(0);
    await input.getByRole("button", { name: "Edit full screen" }).tap();
    await expect(dialog).toBeVisible();
    await expect
      .poll(() => editor.evaluate((el) => el.clientHeight))
      .toBeGreaterThan(500);

    // A software keyboard can leave very little room for the exit actions.
    await page.setViewportSize({ width: 320, height: 380 });
    const view = dialog.getByRole("button", { name: "View output" });
    await expect(view).toBeInViewport({ ratio: 1 });
    await expect(dialog.getByRole("button", { name: /Done/ })).toBeInViewport({
      ratio: 1,
    });
    expect(
      await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)
    ).toBe(true);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBe(320);
    await view.tap();
    await expect(output).toBeFocused();
    await expect(input.getByTitle(name)).toBeVisible();
    const downloading = page.waitForEvent("download");
    await output.getByRole("button", { name: "Download" }).tap();
    const path = await (await downloading).path();
    if (!path) throw new Error("Missing JSON download");
    expect(JSON.parse(await readFile(path, "utf8"))).toEqual(rows);
  });

  test("preserves the caret, undo history and live validation across edits", async ({
    page,
  }) => {
    await page.goto("/en/tools/json/formatter");
    const editor = inputEditor(page);
    const open = page.getByRole("button", { name: "Edit full screen" });
    const dialog = page.getByRole("dialog", { name: "Input" });
    const done = dialog.getByRole("button", { name: /Done/ });
    // The output remains mounted behind the modal but is inert while editing.
    const output = page.locator("#panel-output");
    await editor.locator(".view-lines").tap();
    await page.keyboard.insertText('{"id":123}');
    await expect(output.locator(".view-lines")).toContainText("123");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await open.tap();
    await expect(editor.locator(":focus").first()).toBeFocused();
    await page.keyboard.insertText("4");
    await expect(output.locator(".view-lines")).toContainText("1243");
    await done.tap();
    await expect(dialog).toHaveCount(0);
    await open.tap();
    await expect(editor.locator(":focus").first()).toBeFocused();
    await page.keyboard.press("Control+z");
    await expect(output.locator(".view-lines")).toContainText("123");

    await page.keyboard.press("End");
    await page.keyboard.press("Backspace");
    await expect(output.locator(".output-status-error")).toHaveCount(1);
    await page.keyboard.insertText("}");
    await expect(output.locator(".view-lines")).toContainText("123");

    await done.press("Alt+Shift+Backspace");
    await done.press("Control+k");
    await expect(
      page.getByRole("dialog", { name: "Search tools" })
    ).toHaveCount(0);
    await page.keyboard.press("Escape");
    await expect(open).toBeFocused();
    await expect(editor.locator(".view-lines")).toContainText("123");
  });
});

test("the mobile full-screen editor stays out of the desktop split layout", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/en/tools/json/formatter");
  await expect(inputEditor(page)).toBeVisible();
  await expect(
    page.getByRole("separator", { name: "Resize panels" })
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Edit full screen" })
  ).toHaveCount(0);
});

test("phone Back exits full screen without losing the edit or consuming the previous page", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/en");
  const link = page
    .getByRole("region", { name: "Quick access" })
    .getByRole("link", { name: "JSON Formatter", exact: true });
  await link.click();
  const editor = inputEditor(page);
  const open = page.getByRole("button", { name: "Edit full screen" });
  await open.click();
  await page.keyboard.insertText('{"count":206}');
  await expect(page.locator("#panel-output .view-lines")).toContainText("206");
  await page.goBack();
  await expect(open).toBeFocused();
  await expect(editor.locator(".view-lines")).toContainText("206");
  await expect(page).toHaveURL(/\/en\/tools\/json\/formatter\/?$/);
  // Dismissing from the editor itself also releases the scroll and focus locks.
  await open.press("Enter");
  await expect(editor.locator(":focus").first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
  await expect(page.getByRole("banner")).toBeVisible();
  await page.goBack();
  await expect(link).toBeVisible();
});

test("a full-screen comparison keeps the active input across rotation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/en/tools/json/json-schema-validator-tool");
  const left = page.getByRole("tabpanel", { name: "JSON data" });
  await left.locator(".monaco-editor .view-lines").click();
  await page.keyboard.insertText('{"id":1}');
  await page.getByRole("tab", { name: "JSON Schema" }).click();
  await page.getByRole("button", { name: "Edit full screen" }).click();
  const dialog = page.getByRole("dialog", { name: "JSON Schema" });
  await expect(dialog).toBeVisible();
  await page.keyboard.insertText('{"required":["id"]}');
  const download = page.locator('#panel-output button[aria-label="Download"]');
  await expect(download).toHaveCount(1);
  await page.setViewportSize({ width: 812, height: 375 });
  await expect(dialog).toBeInViewport({ ratio: 0.99 });
  await expect(dialog.locator(".monaco-editor :focus").first()).toBeFocused();
  await page.keyboard.press("Backspace");
  await expect(download).toHaveCount(0);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.keyboard.insertText("}");
  await dialog.getByRole("button", { name: "View output" }).click();
  await expect(page.locator("#panel-output")).toBeFocused();
  await expect(download).toBeVisible();
  await page.getByRole("tab", { name: "JSON data" }).click();
  await expect(left.locator(".view-lines")).toContainText("id");
});

test("full-screen editing keeps newly generated tool actions out of the focus order", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/en/tools/math/prime-checker");
  await page
    .locator("#panel-input")
    .getByRole("button", { name: "Text", exact: true })
    .click();
  await page.getByRole("button", { name: "Edit full screen" }).click();
  await page.keyboard.insertText("91");
  const factor = page.getByText("Factor this number", { exact: true });
  await expect(factor).toBeAttached();
  await factor.evaluate((el) => el.focus());
  await expect(inputEditor(page).locator(":focus").first()).toBeFocused();
  await page.getByRole("button", { name: "Done", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Edit full screen" })
  ).toBeFocused();
  await factor.focus();
  await expect(factor).toBeFocused();
});
