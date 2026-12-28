import { expect, searchShortcut, test, type Page } from "./browser-test";
test.beforeEach(async ({ page }) => {
  await page.route("**/api/search-outcome/**", (route) =>
    route.fulfill({ status: 204 })
  );
});

async function delayCatalog(page: Page): Promise<() => void> {
  let release!: () => void;
  const delayed = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/en/search-index.json", async (route) => {
    await delayed;
    await route.continue();
  });
  return release;
}

test("inline homepage search honors Enter during a cold catalog download", async ({
  page,
}) => {
  const release = await delayCatalog(page);
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/en");
  const input = page.getByRole("searchbox", { name: "Search developer tools" });
  await expect(page.locator(".home-hero")).toHaveCSS("width", "320px");
  await input.fill("extract a field from JSON");
  await input.press("Enter");
  release();
  await expect(page).toHaveURL(/\/en\/tools\/json\/path-query\/?$/);
});

test("inline homepage search cancels a pending submit on edit and lets the keyboard browse links", async ({
  page,
}) => {
  const release = await delayCatalog(page);
  await page.goto("/en");
  const input = page.getByRole("searchbox", { name: "Search developer tools" });
  await input.fill("next cron run");
  await input.press("Enter");
  await input.fill("json");
  release();
  const links = page.locator("#home-tool-results a[data-home-tool]");
  await expect(links.nth(1)).toBeVisible();
  await expect(input).toBeFocused();
  await input.press("ArrowDown");
  await expect(links.first()).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(links.nth(1)).toBeFocused();
  await page.keyboard.press("ArrowUp");
  await expect(links.first()).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("json");
  await input.press("Escape");
  await expect(input).toHaveValue("");
  await expect(
    page.getByRole("region", { name: "Quick access" })
  ).toBeVisible();
});

test("inline homepage search preserves the query on retry and shares the index with the palette", async ({
  page,
}) => {
  let requests = 0;
  await page.route("**/en/search-index.json", async (route) => {
    requests++;
    if (requests === 1) await route.fulfill({ status: 503, body: "" });
    else await route.continue();
  });
  await page.goto("/en");
  const input = page.getByRole("searchbox", { name: "Search developer tools" });
  await expect(input).toBeVisible();
  expect(requests).toBe(0);
  await input.fill("next cron run");
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(input).toHaveValue("next cron run");
  await expect(
    page.locator("#home-tool-results a[data-home-tool]").first()
  ).toHaveAttribute("href", "/en/tools/datetime/cron-next-runs");

  await input.press(await searchShortcut(page));
  const dialog = page.getByRole("dialog", { name: "Search tools" });
  const palette = dialog.getByRole("combobox");
  await expect(palette).toBeFocused();
  await palette.fill("pretty print JSON");
  await expect(dialog.getByRole("option").first()).toContainText(
    "JSON Formatter"
  );
  await palette.press("Escape");
  await expect(input).toHaveValue("next cron run");
  expect(requests).toBe(2);
});
