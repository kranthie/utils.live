import type { Locator, Page } from "@playwright/test";

/** The editable tool input can mount after the read-only examples on the same page. */
export function inputEditor(page: Page): Locator {
  return page
    .getByRole("region", { name: /drag and drop a file here/i })
    .locator(".monaco-editor");
}
