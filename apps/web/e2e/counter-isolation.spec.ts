import { expect, test } from "./browser-test";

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
