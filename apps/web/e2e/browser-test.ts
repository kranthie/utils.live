import { test as base, type Page } from "@playwright/test";

export { expect, type Locator, type Page } from "@playwright/test";

// The emulated browser (notably WebKit on Linux) may use a different
// shortcut from the Playwright host. Exercise the platform the user sees.
export async function primaryShortcut(
  page: Page,
  key: string
): Promise<string> {
  const apple = await page.evaluate(() => /mac/i.test(navigator.userAgent));
  return (apple ? "Meta+" : "Control+") + key;
}
export function searchShortcut(page: Page): Promise<string> {
  return primaryShortcut(page, "k");
}

// Keep browser cache behavior intact for release checks. A route handler
// would disable the HTTP cache for the entire page. Intercept only the counter endpoints and discard beacons.
export const test = base.extend({
  context: async ({ context }, provide) => {
    await context.addInitScript(() => {
      function counter(value: string | URL | Request): boolean {
        const url = new URL(
          value instanceof Request ? value.url : value.toString(),
          document.baseURI
        );
        return (
          url.origin === location.origin &&
          (url.pathname === "/api/analytics" ||
            url.pathname.startsWith("/api/search-outcome/"))
        );
      }
      navigator.sendBeacon = () => true;
      const send = window.fetch.bind(window);
      window.fetch = (resource, options) =>
        counter(resource)
          ? Promise.resolve(new Response(null, { status: 204 }))
          : send(resource, options);
    });
    await provide(context);
  },
});

// Tests of event payloads need to see the actual requests. Their page handlers
// run first. Catch every remaining counter request before it reaches the site.
export const observeEvents = base.extend({
  context: async ({ context }, provide) => {
    await context.route("**/api/analytics", (route) =>
      route.fulfill({ status: 204 })
    );
    await context.route("**/api/search-outcome/**", (route) =>
      route.fulfill({ status: 204 })
    );
    await provide(context);
  },
});
