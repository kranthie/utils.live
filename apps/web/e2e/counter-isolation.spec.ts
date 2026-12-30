import { expect, observeEvents, test } from "./browser-test";

for (const [name, run] of [
  ["release", test],
  ["event inspection", observeEvents],
] as const) {
  run(
    `${name} checks cannot record Cloudflare browser visits`,
    async ({ page }) => {
      const sent: string[] = [];
      // Keep the test itself safe on a deployed site, even on a regression.
      await page.route("**/cdn-cgi/rum*", async (route) => {
        sent.push(route.request().url());
        await route.fulfill({ status: 204 });
      });
      const navigation = await page.goto("/en");
      const result = await page.evaluate(async () => {
        const paths = [
          "/cdn-cgi/rum?",
          "https://cloudflareinsights.com/cdn-cgi/rum?test=1",
        ];
        const beacons = paths.map((url) => navigator.sendBeacon(url, "{}"));
        const responses = await Promise.all(
          paths.map((url) => fetch(url, { method: "POST", keepalive: true }))
        );
        const xhr = new XMLHttpRequest();
        for (const path of paths) {
          xhr.open("POST", path);
          xhr.send("{}");
        }
        // Reusing the same object for an unrelated request must still work.
        const release = await new Promise<number>((resolve) => {
          xhr.open("GET", "/release.json");
          xhr.onloadend = () => resolve(xhr.status);
          xhr.send();
        });
        return { beacons, statuses: responses.map((r) => r.status), release };
      });
      expect(result).toEqual({
        beacons: [true, true],
        statuses: [204, 204],
        release: 200,
      });
      expect(sent).toEqual([]);
      expect(navigation?.request().headers()["user-agent"]).toContain(
        "UtilsLiveCheck/1.0"
      );
    }
  );
}

test("synthetic tool and search events stay out of the site's usage counters", async ({
  page,
}) => {
  const sent: string[] = [];
  // A second layer keeps this check safe to run against production even if
  // the shared counter filter regresses.
  await page.route("**/api/**", async (route) => {
    sent.push(new URL(route.request().url()).pathname);
    await route.fulfill({ status: 204 });
  });
  await page.goto("/en/tools/json/formatter");
  const results = await page.evaluate(async () => {
    const beacon = navigator.sendBeacon("/api/analytics", "{}");
    const requests = await Promise.all([
      fetch("/api/analytics", { method: "POST" }),
      fetch(new URL("/api/search-outcome/matched", location.origin), {
        method: "POST",
      }),
      fetch(new Request("/api/search-outcome/empty", { method: "POST" })),
      fetch("/release.json"),
    ]);
    return { beacon, statuses: requests.map((response) => response.status) };
  });
  expect(results).toEqual({ beacon: true, statuses: [204, 204, 204, 200] });
  expect(sent).toEqual([]);
});
