import { test, expect } from "@playwright/test";

test.describe("Home Page", () => {
  test("should display the landing page", async ({ page }) => {
    await page.goto("/");

    // Check for main heading
    await expect(
      page.getByRole("heading", { name: /developer utilities,?\s*instantly/i })
    ).toBeVisible();

    // Check for utils.live branding in header
    await expect(page.getByText("utils.live").first()).toBeVisible();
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
