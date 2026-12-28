import { test as base, type Page } from "@playwright/test";

export { expect, type Locator, type Page } from "@playwright/test";

// The emulated browser (notably WebKit on Linux) may use a different
// shortcut from the Playwright host. Exercise the platform the user sees.
export async function searchShortcut(page: Page): Promise<string> {
  const apple = await page.evaluate(() => /mac/i.test(navigator.userAgent));
  return apple ? "Meta+k" : "Control+k";
}

// These workflows can also be run against a deployed site. Keep synthetic
// tool views, executions and copy events out of the app's usage counters.
// Dedicated analytics tests import Playwright directly and inspect requests.
export const test = base.extend({
  context: async ({ context }, provide) => {
    await context.addInitScript(() => {
      navigator.sendBeacon = () => true;
    });
    await provide(context);
  },
});
