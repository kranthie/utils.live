import { test as base } from "@playwright/test";

export { expect, type Locator, type Page } from "@playwright/test";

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
