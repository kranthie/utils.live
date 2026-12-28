import { expect, test } from "@playwright/test";

test.use({ hasTouch: true, viewport: { width: 320, height: 740 } });

test("the unit control opens to the current value and accepts keyboard choices on a phone", async ({
  page,
}) => {
  await page.goto("/en/tools/datetime/epoch-converter");
  const unit = page.getByRole("combobox", { name: "Input Unit" });
  await expect(unit).toBeEnabled();
  expect(
    await unit
      .locator("span")
      .first()
      .evaluate((n) => n.scrollWidth <= n.clientWidth)
  ).toBe(true);
  await expect(page.getByRole("button", { name: /^Options/ })).toHaveCount(0);
  await unit.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("listbox")).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(unit).toHaveText("seconds");
  await expect(unit).toBeFocused();
  await page.keyboard.press("Space");
  await expect(
    page.getByRole("option", { name: "seconds", exact: true })
  ).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Enter");
  await expect(unit).toHaveText("milliseconds");
  await page.getByRole("button", { name: "Reset options to defaults" }).click();
  await expect(unit).toHaveText("Auto-detect unit");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(unit).toHaveText("milliseconds");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});

test("format search clears dismissed filters and long choices fit the small toolbar", async ({
  page,
}) => {
  await page.goto("/en/tools/api/curl-converter");
  const target = page.getByRole("combobox", { name: "Target", exact: true });
  await expect(target).toBeEnabled();
  await target.click();
  const search = page.getByRole("dialog").getByRole("combobox");
  await search.fill("axios");
  await expect(page.getByRole("option")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await target.click();
  await expect(search).toHaveValue("");
  await search.fill("python");
  await expect(page.getByRole("option")).toHaveCount(1);
  await page.keyboard.press("Enter");
  await expect(target).toHaveText("python-requests");
  await expect(
    page.getByRole("button", { name: "Editor settings", exact: true })
  ).toBeVisible();
  expect(
    await target
      .locator("span")
      .first()
      .evaluate((n) => n.scrollWidth <= n.clientWidth)
  ).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});

test("the workday switch and sample notification leave room for touch", async ({
  page,
}) => {
  await page.goto("/en/tools/datetime/workdays-calculator");
  const toggle = page.getByRole("switch", { name: "Exclude Weekends" });
  await expect(toggle).toBeEnabled();
  const label = page.locator(".compact-option label");
  expect(await label.evaluate((n) => n.clientHeight)).toBeLessThanOrEqual(40);
  await label.tap();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  await expect(
    page.getByRole("button", { name: "Reset options to defaults" })
  ).toBeVisible();
  await page.getByRole("button", { name: "Load sample data" }).tap();
  const close = page.locator("[data-sonner-toast] [data-close-button]").first();
  await expect(close).toBeVisible();
  expect(
    await close.evaluate((node) => {
      const area = node.getBoundingClientRect();
      const toast = node
        .closest("[data-sonner-toast]")!
        .getBoundingClientRect();
      return (
        area.width >= 44 &&
        area.height >= 44 &&
        area.top >= toast.top &&
        area.bottom <= toast.bottom &&
        area.left >= toast.left &&
        area.right <= toast.right
      );
    })
  ).toBe(true);
  await close.tap();
  await expect(close).toBeHidden();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});
