import { expect, test } from "@playwright/test";
import { chooseTheme } from "./theme-helpers";

test("navigation theme keeps both About page headings readable when switching themes", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/en/about");
  const main = page.getByRole("main");
  const stat = main.getByText("100%", { exact: true });
  for (const theme of ["Dark", "Light"] as const) {
    await chooseTheme(page, theme);
    const primary = await stat.evaluate((node) => getComputedStyle(node).color);
    await expect(main.locator("h1 span")).toHaveCSS("color", primary);
    await expect(main.locator("h2 span")).toHaveCSS("color", primary);
  }
});

test("mobile navigation shows the full name of a long search result", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/en/tools");
  await page.getByRole("button", { name: "Open menu" }).click();
  const drawer = page.getByRole("dialog", { name: "utils.live" });
  await drawer.getByRole("button", { name: "Search tools" }).click();
  const dialog = page.getByRole("dialog", { name: "Search tools" });
  const title = "Validate JSON Data Against a Schema";
  await dialog.getByRole("combobox").fill(title);
  const result = dialog.getByRole("option").getByText(title, { exact: true });
  await expect(result).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(
    await result.evaluate((node) => node.scrollWidth <= node.clientWidth)
  ).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});
