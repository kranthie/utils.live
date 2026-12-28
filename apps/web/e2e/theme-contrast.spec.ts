import { expect, test } from "@playwright/test";
import { minimumContrast } from "./theme-helpers";

for (const theme of ["dark", "light"] as const) {
  test(`site contrast keeps required fields, validation and notifications legible in ${theme} mode`, async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.emulateMedia({
      colorScheme: theme === "dark" ? "light" : "dark",
      reducedMotion: "reduce",
    });
    await page.addInitScript(
      (value) => localStorage.setItem("utils.live:theme", value),
      theme
    );
    await page.goto("/en/contact");
    await expect(page.locator("html")).toHaveClass(new RegExp(theme));
    const marker = page
      .locator("main form label")
      .getByText("*", { exact: true })
      .first();
    await expect(marker).toBeVisible();
    expect(await minimumContrast(marker)).toBeGreaterThanOrEqual(4.5);
    const input = page.locator("main form input[placeholder]").first();
    await expect(input).toBeVisible();
    expect(await minimumContrast(input, "placeholder")).toBeGreaterThanOrEqual(
      4.5
    );
    expect(await minimumContrast(input, "border")).toBeGreaterThanOrEqual(3);

    await page.goto("/en/tools/math/prime-factorization");
    await page
      .getByRole("textbox", { name: "Number", exact: true })
      .fill("1.5");
    const message = page
      .getByRole("alert")
      .filter({ hasText: /Enter a whole number/ });
    await expect(message).toBeVisible();
    expect(await minimumContrast(message)).toBeGreaterThanOrEqual(4.5);
    await page.getByRole("button", { name: "Load Example" }).first().click();
    await page
      .getByRole("dialog", { name: "Replace current input?" })
      .getByRole("button", { name: "Load Example" })
      .click();
    const toast = page.locator('[data-sonner-toast][data-type="success"]');
    await expect(toast).toBeVisible();
    expect(await minimumContrast(toast)).toBeGreaterThanOrEqual(4.5);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBe(320);
  });
}
