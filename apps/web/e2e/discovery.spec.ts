import { expect, test } from "@playwright/test";
import { minimumContrast } from "./theme-helpers";

test("a directory pin appears once in the palette and still works after clearing recent visits", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/en/tools/json");
  const pin = page.getByRole("button", {
    name: "Pin JSON to CSV",
    exact: true,
  });
  // press() sends keys even when the static HTML control is still disabled.
  await expect(pin).toBeEnabled();
  await pin.press("Enter");
  await expect(
    page.getByRole("button", { name: "Unpin JSON to CSV" })
  ).toBeFocused();
  await page.goto("/en/tools");
  const open = page.getByRole("button", { name: "Search", exact: true });
  await open.click();
  const palette = page.getByRole("dialog", { name: "Search tools" });
  const pinned = palette.getByRole("group", { name: "Quick access" });
  const tool = pinned.getByRole("option", { name: "JSON to CSV", exact: true });
  await expect(tool).toBeVisible();
  await tool.click();
  await expect(page).toHaveURL(/\/en\/tools\/json\/to-csv$/);
  await open.click();
  await expect(palette.getByRole("group", { name: "Recent" })).toContainText(
    "JSON to CSV"
  );
  await expect(tool).toHaveCount(0);
  await expect(
    palette.getByRole("option", { name: /JSON to CSV/ })
  ).toHaveCount(1);
  await palette.getByRole("button", { name: "Clear recent tools" }).click();
  await expect(tool).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375
  );
});

test("the homepage shortcut opens search and category controls keep their accessible states", async ({
  page,
}) => {
  await page.goto("/en");
  const open = page.getByRole("button", { name: "Search tools", exact: true });
  await open.click();
  await expect(
    page.getByRole("combobox", { name: "Search tools" })
  ).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
  const input = page.locator("#home-search");
  await input.fill("zzzzz-nothing-found");
  const clear = page.getByRole("button", { name: "Clear and browse tools" });
  await clear.click();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("");
  await page.goto("/en/tools/json");
  const core = page.getByRole("button", { name: /^Core / });
  await core.click();
  await expect(core).toHaveAttribute("aria-pressed", "true");
  await core.click();
  await expect(core).toHaveAttribute("aria-pressed", "false");
});

for (const colorScheme of ["dark", "light"] as const) {
  test(
    "homepage and tool discovery use readable labels in " + colorScheme,
    async ({ page }) => {
      await page.emulateMedia({ colorScheme });
      await page.goto("/en");
      await page.evaluate(() => document.fonts.ready);
      await expect(page.locator("html")).toHaveClass(new RegExp(colorScheme));
      expect(
        await minimumContrast(
          page.locator(".home-entry a > span:last-child > span")
        )
      ).toBeGreaterThanOrEqual(4.5);
      expect(
        await minimumContrast(page.locator("#home-search"), "placeholder")
      ).toBeGreaterThanOrEqual(4.5);
      for (const width of [320, 375, 428, 640, 767, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 780 });
        const size = await page.evaluate(
          () => document.documentElement.scrollWidth
        );
        expect(size).toBe(width);
      }
      await page.goto("/en/tools/json");
      await expect(
        page.getByRole("heading", { name: "JSON Tools", exact: true })
      ).toBeVisible();
      expect(
        await minimumContrast(
          page.locator("main .tool-link a > span:last-child > span")
        )
      ).toBeGreaterThanOrEqual(4.5);
    }
  );
}
