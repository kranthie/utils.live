import { expect, test } from "@playwright/test";
import { inputEditor } from "./input-editor";

test.use({ hasTouch: true, viewport: { width: 320, height: 740 } });

test("tool theme keeps option menus aligned and switches distinct on a phone", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.addInitScript(() =>
    localStorage.setItem("utils.live:theme", "dark")
  );
  await page.goto("/en/tools/text/line-sorter");
  await expect(inputEditor(page)).toBeVisible();
  await expect(page.locator("html")).toHaveClass(/dark/);
  const options = page.getByRole("button", { name: /^Options/ });
  if ((await options.getAttribute("aria-expanded")) === "false") {
    await options.click();
  }
  const trigger = page.getByRole("combobox", { name: /^Order/ });
  await trigger.click();
  const menu = page.getByRole("dialog");
  await expect(menu).toBeVisible();
  await expect(menu).toHaveCSS(
    "width",
    await trigger.evaluate((node) => getComputedStyle(node).width)
  );
  await page.getByRole("option", { name: "desc", exact: true }).click();
  await expect(menu).toBeHidden();
  await expect(trigger).toHaveText("desc");

  const toggle = page.getByRole("switch", { name: /^Case Sensitive/i });
  const track = toggle.locator(":scope > span").first();
  await expect(toggle).toHaveAttribute("aria-checked", "false");
  expect(await toggle.evaluate((n) => n.clientHeight)).toBeGreaterThanOrEqual(
    44
  );
  expect(await track.evaluate((n) => n.clientWidth > n.clientHeight)).toBe(
    true
  );
  const off = await track.evaluate(
    (node) => getComputedStyle(node).backgroundColor
  );
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-checked", "true");
  await expect(track).not.toHaveCSS("background-color", off);
});

test("tool theme keeps long regex matches and pattern errors inside a phone viewport", async ({
  page,
}) => {
  await page.goto("/en/tools/regex/regex-tester");
  await expect(inputEditor(page)).toBeVisible();
  await page.getByRole("tab", { name: "Test suite" }).click();
  const suite = page.getByRole("region", { name: "Test suite" });
  const pattern = suite.getByLabel("Suite pattern");
  const run = suite.getByRole("button", { name: "Run cases" });
  await pattern.fill("(\\w+)");
  await suite.getByLabel("Test input").fill("abc".repeat(70));
  await run.click();
  await expect(suite.getByRole("status")).toHaveText("1 of 1 passed.");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );

  await pattern.fill("[" + "xyz".repeat(56));
  await run.click();
  await expect(suite.getByRole("status")).toContainText(
    "Invalid JavaScript pattern or flags."
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});
