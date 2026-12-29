import type { BrowserContext } from "@playwright/test";

/**
 * Chromium verifies native integration. Firefox and WebKit use an in-memory
 * text clipboard to check the copy payload without a platform permission UI.
 */
export async function enableTextClipboard(
  context: BrowserContext
): Promise<void> {
  if (context.browser()?.browserType().name() === "chromium") {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    return;
  }
  await isolateClipboard(context);
}

// Parallel tests must not read each other's most recent copy.
export async function isolateClipboard(context: BrowserContext): Promise<void> {
  await context.addInitScript(() => {
    let value = "";
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        readText: () => Promise.resolve(value),
        writeText: (text: string) => {
          value = text;
          return Promise.resolve();
        },
      },
    });
  });
}
