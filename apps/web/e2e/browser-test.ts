import { setTimeout as pause } from "node:timers/promises";
import { test as base, type Page, type BrowserContext } from "@playwright/test";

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

// Runs in every document before app code and Cloudflare's injected script.
// Avoid context.route here because enabling routing disables the HTTP cache.
function isolateReports(observeCounters: boolean): void {
  function block(resource: string | URL | Request): boolean {
    const url = new URL(
      resource instanceof Request ? resource.url : resource.toString(),
      document.baseURI
    );
    const local = url.origin === location.origin;
    if (url.pathname === "/cdn-cgi/rum" || url.pathname === "/cdn-cgi/rum/") {
      return local || url.origin === "https://cloudflareinsights.com";
    }
    return (
      !observeCounters &&
      local &&
      (url.pathname === "/api/analytics" ||
        url.pathname.startsWith("/api/search-outcome/"))
    );
  }

  const beacon = navigator.sendBeacon.bind(navigator);
  navigator.sendBeacon = (url, data) => block(url) || beacon(url, data);
  const send = window.fetch.bind(window);
  window.fetch = (resource, options) =>
    block(resource)
      ? Promise.resolve(new Response(null, { status: 204 }))
      : send(resource, options);

  // The performance beacon can fall back to XHR. A request object may be
  // opened again against a different URL, so evaluate every open().
  window.XMLHttpRequest = class extends XMLHttpRequest {
    private suppressed = false;

    override open(
      method: string,
      url: string | URL,
      async = true,
      user?: string | null,
      password?: string | null
    ): void {
      this.suppressed = block(url);
      super.open(method, url, async, user, password);
    }

    override send(body?: Document | XMLHttpRequestBodyInit | null): void {
      if (this.suppressed) this.abort();
      else super.send(body);
    }
  };
}

// Report only a coarse response type. Never log user input, URLs or
// request headers. A challenge must not hide a failed browser assertion.
async function prepareDeployment(
  context: BrowserContext,
  retry: number
): Promise<void> {
  if (!process.env.PLAYWRIGHT_BASE_URL) return;
  const target = new URL(process.env.PLAYWRIGHT_BASE_URL).origin;
  // A fresh browser per test downloads many of the same assets. Leave a
  // gap between deployed checks, including retries. Local exports run at full speed.
  await pause(3000);
  const reported = new Set<string>();
  context.on("response", (response) => {
    if (new URL(response.url()).origin !== target) return;
    if (response.headers()["cf-mitigated"] !== "challenge") return;
    const type = response.request().resourceType();
    if (reported.has(type)) return;
    reported.add(type);
    console.warn(
      "::warning::Cloudflare challenged a " +
        type +
        " request (HTTP " +
        response.status() +
        ", attempt " +
        (retry + 1) +
        ", " +
        new Date().toISOString() +
        "). Verify the release and inspect Security Events."
    );
  });
}

export const test = base.extend({
  context: async ({ context }, provide, info) => {
    await prepareDeployment(context, info.retry);
    await context.addInitScript(isolateReports, false);
    await provide(context);
  },
});

// Tests of event payloads need to see the actual requests. Their page handlers
// run first. Catch every remaining counter request before it reaches the site.
export const observeEvents = base.extend({
  context: async ({ context }, provide, info) => {
    await prepareDeployment(context, info.retry);
    await context.addInitScript(isolateReports, true);
    await context.route(
      (url) => url.pathname === "/api/analytics",
      (route) => route.fulfill({ status: 204 })
    );
    await context.route("**/api/search-outcome/**", (route) =>
      route.fulfill({ status: 204 })
    );
    await provide(context);
  },
});
