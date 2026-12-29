import { observeEvents as test, searchShortcut, expect } from "./browser-test";

test("task search opens the intended tool and reports only completed palette outcomes", async ({
  page,
}) => {
  const outcomes: { path: string; method: string; body: string | null }[] = [];
  await page.route("**/api/search-outcome/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    outcomes.push({
      path: url.pathname + url.search,
      method: request.method(),
      body: request.postData(),
    });
    await route.fulfill({ status: 204 });
  });
  await page.goto("/en/tools?q=remove%20photo%20location");
  const results = page
    .locator("main section")
    .filter({ has: page.getByRole("heading", { name: /results? for/i }) });
  await expect(results.getByRole("link").first()).toHaveAttribute(
    "href",
    "/en/tools/image/exif-remover"
  );

  await page.getByRole("button", { name: "Search tools", exact: true }).click();
  const palette = page.getByRole("dialog", { name: "Search tools" });
  const query = palette.getByRole("combobox");
  await query.fill("zzzznonexistent-tool");
  await expect(
    palette.getByText("No tools found.", { exact: true })
  ).toBeVisible();
  expect(outcomes).toEqual([]);
  await page.keyboard.press("Escape");
  await expect
    .poll(() => outcomes)
    .toEqual([
      { path: "/api/search-outcome/empty", method: "POST", body: null },
    ]);

  await page.keyboard.press(await searchShortcut(page));
  await query.fill("next cron run");
  await expect(palette.getByRole("option").first()).toContainText(
    "Cron Next Runs"
  );
  await query.fill("extract a field from JSON");
  const first = palette.getByRole("option").first();
  await expect(first).toContainText("JSON Path Query");
  await query.press("Enter");
  await expect(page).toHaveURL(/\/en\/tools\/json\/path-query\/?$/);
  await expect
    .poll(() => outcomes)
    .toEqual([
      { path: "/api/search-outcome/empty", method: "POST", body: null },
      { path: "/api/search-outcome/matched", method: "POST", body: null },
    ]);
});
