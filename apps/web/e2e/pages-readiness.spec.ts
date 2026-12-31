import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { checkAgent } from "../../../scripts/check-traffic";
import { waitForPages, type Probe } from "./pages-readiness";
import { expect, test, type Page } from "./browser-test";

// The gate reads the static responses. Hydration and real user actions
// run separately after the selected build is present on all three routes.
test.use({ javaScriptEnabled: false, serviceWorkers: "block" });
test.describe.configure({ retries: 0 });

async function documentProbe(page: Page): Promise<Probe> {
  // Routing disables the browser cache. Each sample must reach the edge,
  // and scripts, styles, fonts and reporting beacons aren't needed here.
  await page.route("**/*", (route) =>
    route.request().isNavigationRequest() ? route.fallback() : route.abort()
  );
  return async (url: string) => {
    const response = await page.goto(url, { timeout: 10_000 });
    if (!response) throw new Error("Missing Pages response.");
    const request = response.request();
    if (!request.headers()["user-agent"]?.includes(checkAgent))
      throw new Error("Missing browser check label.");
    return {
      status: response.status(),
      // Playwright joins repeated Server-Timing fields with newlines.
      // Read only the requested header instead of reserializing the block.
      headers: {
        get: (name) => response.headers()[name.toLowerCase()] ?? null,
      },
      redirected: request.redirectedFrom() !== null || response.url() !== url,
      json: () => response.json(),
      text: () => response.text(),
    };
  };
}

if (process.env.PLAYWRIGHT_BASE_URL !== undefined) {
  test("deployed pages match the selected commit twice @pages-ready", async ({
    page,
  }) => {
    test.setTimeout(270_000);
    await waitForPages(
      process.env.PLAYWRIGHT_BASE_URL,
      process.env.EXPECTED_RELEASE,
      { probe: await documentProbe(page) }
    );
  });
} else {
  // The deployment command selects only @pages-ready. These local fixtures
  // cannot satisfy it when its target or commit is missing.
  const base = "https://0123abcd.utils-live.pages.dev";
  const sha = "a".repeat(40);
  const id = createHash("sha256").update(sha).digest("hex");
  const paths = ["/release.json", "/en", "/en/tools/csv/to-json"];
  const marker = { json: { id } };
  const html = (build = id): { contentType: string; body: string } => ({
    contentType: "text/html",
    body: '<html data-page-build="' + build + '"><body></body></html>',
  });

  test("a stale tool requires two subsequent fresh browser samples", async ({
    page,
  }) => {
    const seen: string[] = [];
    await page.context().route("**/*", async (route) => {
      const url = new URL(route.request().url());
      expect(url.origin).toBe(base);
      seen.push(url.pathname);
      await route.fulfill(
        url.pathname === "/release.json"
          ? marker
          : html(seen.length === 3 ? "b".repeat(64) : id)
      );
    });
    await waitForPages(base, sha, {
      probe: await documentProbe(page),
      pause: async () => {},
    });
    expect(seen).toEqual([...paths, ...paths, ...paths]);
  });

  test("repeated timing headers are valid but a redirect to the same marker fails", async ({
    page,
  }) => {
    // A map of mocked headers cannot represent repeated fields on the wire.
    const server = createServer((request, response) => {
      if (request.url === "/redirect") {
        response.writeHead(308, { Location: "/release.json" }).end();
        return;
      }
      response.setHeader("Server-Timing", ["edge;dur=3", "origin;dur=5"]);
      response.setHeader("Content-Type", "application/json");
      response.end(JSON.stringify(marker.json));
    });
    await new Promise<void>((resolve, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve);
    });
    try {
      const address = server.address();
      if (!address || typeof address === "string") throw new Error("No port");
      const local = "http://127.0.0.1:" + address.port;
      const probe = await documentProbe(page);
      const response = await probe(local + "/release.json");
      expect(await response.json()).toEqual(marker.json);
      await expect(
        waitForPages(base, sha, { probe: () => probe(local + "/redirect") })
      ).rejects.toThrow(/redirect/);
    } finally {
      server.close();
    }
  });

  test("a browser challenge or HTTP error stops verification", async ({
    page,
  }) => {
    const probe = await documentProbe(page);
    for (const status of [403, 200, 503]) {
      const challenge = status !== 503;
      let count = 0;
      await page.context().route("**/*", (route) => {
        count++;
        return route.fulfill({
          status,
          headers: challenge ? { "cf-mitigated": "challenge" } : {},
          body: "Unavailable",
        });
      });
      await expect(waitForPages(base, sha, { probe })).rejects.toThrow(
        challenge ? /challenged/ : /HTTP 503/
      );
      expect(count).toBe(1);
      await page.context().unroute("**/*");
    }
  });
}
