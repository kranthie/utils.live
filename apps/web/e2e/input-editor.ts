import type { Locator, Page } from "@playwright/test";

/** The editable tool input can mount after the read-only examples on the same page. */
export function inputEditor(page: Page): Locator {
  return page
    .getByRole("region", { name: /^Enter .+ input\.\.\./i })
    .locator(".monaco-editor");
}
