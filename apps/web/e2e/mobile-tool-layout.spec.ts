import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 360, height: 844 } });

test("tool pages with long related descriptions fit the mobile viewport", async ({
  page,
}) => {
  await page.goto("/en/tools/json/formatter");
  await expect(
    page.getByRole("tablist", { name: "Editor panels" })
  ).toBeVisible();
  const related = page.getByRole("heading", { name: "Related Tools" });
  await related.scrollIntoViewIfNeeded();
  await expect(related).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360
  );
});
