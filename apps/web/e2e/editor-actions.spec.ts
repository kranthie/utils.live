import { expect, test, type Locator } from "@playwright/test";
import { inputEditor } from "./input-editor";

// Playwright can scroll an overflow-hidden panel during click(). Check the
// controls in their initial positions before activating any of them.
async function expectActionsInside(
  header: Locator,
  count: number
): Promise<void> {
  await expect(header.getByRole("button")).toHaveCount(count);
  const clipped = await header.evaluate((element) => {
    const bounds = element.getBoundingClientRect();
    const controls = element.querySelectorAll(
      "button, .editor-header-title, .output-status"
    );
    return Array.from(controls)
      .filter((control) => {
        // Find is an extra shortcut on wide panels. The visible button count
        // above still checks that no primary action was hidden at this width.
        if (
          control.matches(".editor-find") &&
          getComputedStyle(control).display === "none"
        )
          return false;
        const rect = control.getBoundingClientRect();
        return (
          rect.width === 0 ||
          rect.height === 0 ||
          rect.left < bounds.left ||
          rect.top < bounds.top ||
          rect.right > bounds.right ||
          rect.bottom > bounds.bottom
        );
      })
      .map(
        (control) => control.getAttribute("aria-label") ?? control.textContent
      );
  });
  expect(clipped).toEqual([]);
}

test.describe("Editor actions on a phone", () => {
  test.use({ viewport: { width: 320, height: 780 }, hasTouch: true });

  test("a long filename keeps clear, copy and download in reach", async ({
    page,
  }) => {
    await page.goto("/en/tools/json/formatter");
    const input = page.getByRole("region", { name: "Input", exact: true });
    const header = input.locator(".editor-header");
    await expect(inputEditor(page)).toBeVisible();
    await expectActionsInside(header, 4);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBe(320);
    const name = "product-specifications-".repeat(5) + "data.json";
    await input.locator('input[type="file"]').setInputFiles({
      name,
      mimeType: "application/json",
      buffer: Buffer.from('{"a":1}'),
    });
    await expect(input.getByTitle(name)).toBeVisible();
    await expectActionsInside(header, 5);

    const output = page.getByRole("region", { name: "Output", exact: true });
    await expect(output.locator(".output-status-success")).toBeVisible();
    await expectActionsInside(output.locator(".editor-header"), 3);
    const rows = await output
      .locator(".editor-header button")
      .evaluateAll(
        (buttons) =>
          new Set(
            buttons.map((button) =>
              Math.round(button.getBoundingClientRect().top)
            )
          ).size
      );
    expect(rows).toBe(1);
    await page.getByRole("button", { name: "Live output" }).tap();
    await expect(output).toBeFocused();
    await expect(output.locator(".editor-header")).toBeInViewport();
    await output.getByRole("button", { name: "Expand result" }).tap();
    const dialog = page.getByRole("dialog", { name: "Output" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Exit full-screen result" }).tap();
    await expect(dialog).toHaveCount(0);
    const downloading = page.waitForEvent("download");
    await output.getByRole("button", { name: "Download" }).tap();
    expect((await downloading).suggestedFilename()).toMatch(/\.json$/);

    await page.getByRole("button", { name: "Back to input" }).tap();
    await expect(input).toBeFocused();
    await expect(header).toBeInViewport();
    await header.getByRole("button", { name: "Clear input" }).tap();
    await expect(input.getByTitle(name)).toHaveCount(0);
    await expectActionsInside(output.locator(".editor-header"), 0);
    await expectActionsInside(header, 4);
  });
});

test("editor actions still fit after resizing either desktop panel", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1024, height: 768 });
  await page.goto("/en/tools/json/formatter");
  const resize = page.getByRole("separator", { name: "Resize panels" });
  await page.getByRole("button", { name: "Load sample data" }).click();
  await expect(page.locator(".output-status-success")).toBeVisible();
  for (const direction of ["ArrowLeft", "ArrowRight"]) {
    const width = direction === "ArrowLeft" ? "20" : "80";
    for (let i = 0; i < 6; i++) await resize.press("Shift+" + direction);
    await expect(resize).toHaveAttribute("aria-valuenow", width);
    await expectActionsInside(
      page.locator(".editor-header").first(),
      direction === "ArrowRight" ? 5 : 4
    );
    await expectActionsInside(page.locator(".editor-header").last(), 3);
  }
});

test("editor actions show the current source and result sizes in UTF-8", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/en/tools/json/formatter");
  const source = '{"name":"Zoë"}';
  const formatted = JSON.stringify({ name: "Zoë" }, null, 2);
  const editor = inputEditor(page);
  await editor.locator(".view-lines").click();
  await page.keyboard.insertText(source);
  const output = page.getByRole("region", { name: "Output", exact: true });
  const copy = output.getByRole("button", {
    name: "Copy to clipboard",
    exact: true,
  });
  await expect(copy).toHaveText("Copy");
  await copy.focus();
  await expect(page.locator(".editor-metrics")).toHaveText([
    "1 line · " + Buffer.byteLength(source) + " Bytes",
    "3 lines · " + Buffer.byteLength(formatted) + " Bytes",
  ]);
  await page.getByRole("button", { name: "Clear input" }).click();
  await expect(page.locator(".editor-metrics")).toHaveCount(0);
  await expect(copy).toHaveCount(0);
});
