import { test, expect } from "@playwright/test";

test.describe("Home Page", () => {
  test("should display the landing page", async ({ page }) => {
    await page.goto("/");

    // Check for main heading
    await expect(
      page.getByRole("heading", { name: /^developer tools/i })
    ).toBeVisible();

    // Check for utils.live branding in header
    await expect(
      page.getByRole("banner").getByRole("link", { name: "utils.live home" })
    ).toBeVisible();
  });

  test("should display categories section", async ({ page }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", { name: /browse by category/i })
    ).toBeVisible();

    // Check for some category cards
    await expect(
      page.locator('a[href="/en/tools/json"]').first()
    ).toBeVisible();
    await expect(
      page.locator('a[href="/en/tools/text"]').first()
    ).toBeVisible();
  });

  test("should display tool demo section", async ({ page }) => {
    await page.goto("/");

    await expect(
      page.getByRole("heading", { name: /see it in action/i })
    ).toBeVisible();
  });
});

test("homepage task links open the intended tools on a narrow screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/en");
  const tasks = page.getByRole("navigation", { name: "Common tasks" });
  for (const [name, destination] of [
    ["Extract a field from JSON", "/en/tools/json/path-query"],
    ["Remove photo metadata", "/en/tools/image/exif-remover"],
    ["Find the next cron run", "/en/tools/datetime/cron-next-runs"],
  ] as const) {
    const link = tasks.getByRole("link", { name });
    await expect(link).toBeInViewport();
    await expect(link).toHaveAttribute("href", destination);
  }
  await tasks.getByRole("link", { name: "Extract a field from JSON" }).click();
  await expect(page.getByRole("textbox", { name: "Query path" })).toBeVisible();
});

test("homepage shortcuts and categories work before opening the full search catalog", async ({
  page,
}) => {
  let requests = 0;
  page.on("request", (request) => {
    if (request.url().includes("/en/search-index.json")) requests++;
  });
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/en");
  const access = page.getByRole("region", { name: "Quick access" });
  const formatter = access.getByRole("link", {
    name: "JSON Formatter",
    exact: true,
  });
  await expect(formatter).toBeInViewport();
  await expect(access.getByRole("link")).toHaveCount(4);
  await expect(
    page.getByRole("region", { name: "Explore tools" }).getByRole("link")
  ).toHaveCount(13);
  await expect(
    access.getByRole("button", { name: "Recent tools" })
  ).toHaveCount(0);
  const categories = page.getByRole("region", { name: "Browse by Category" });
  await expect(categories.getByRole("link")).toHaveCount(8);
  await categories.locator("summary").press("Enter");
  await expect(categories.getByRole("link")).toHaveCount(34);
  await expect(categories.locator('a[href="/en/tools/api"]')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
  await formatter.click();
  await expect(
    page.getByRole("heading", { name: "JSON Formatter", exact: true })
  ).toBeVisible();
  await page
    .getByRole("banner")
    .getByRole("link", { name: "utils.live home" })
    .click();
  const recent = access.getByRole("button", { name: "Recent tools" });
  await expect(recent).toBeVisible();
  expect(requests).toBe(0);
  await recent.click();
  const dialog = page.getByRole("dialog", { name: "Search tools" });
  await expect(dialog.getByRole("option").first()).toHaveText("JSON Formatter");
  expect(requests).toBe(1);
});
