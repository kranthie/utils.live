import type { Locator, Page } from "@playwright/test";

/** The editable tool input can mount after the read-only examples on the same page. */
export function inputEditor(page: Page): Locator {
  return page
    .getByRole("region", { name: /^Enter .+ input\.\.\./i })
    .locator(".monaco-editor");
}

/** Load multiline content verbatim through the same file picker a developer uses. */
export async function uploadText(panel: Locator, value: string): Promise<void> {
  await panel
    .locator("input[type=file]")
    .first()
    .setInputFiles({
      name: "example.txt",
      mimeType: "text/plain",
      buffer: Buffer.from(value),
    });
}

/** Monaco uses the browser platform, which can differ from the test host. */
export async function selectEditorText(page: Page): Promise<void> {
  const mac = await page.evaluate(() => /Mac/i.test(navigator.userAgent));
  await page.keyboard.press(mac ? "Meta+a" : "Control+a");
}
