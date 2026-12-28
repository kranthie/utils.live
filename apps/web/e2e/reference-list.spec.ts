import { expect, test, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

async function download(page: Page, extension: string): Promise<string> {
  const root = page.locator("#panel-output");
  const pending = page.waitForEvent("download");
  await root.getByRole("button", { name: "Download", exact: true }).click();
  const file = await pending;
  expect(file.suggestedFilename().endsWith(extension)).toBe(true);
  return readFile(await file.path(), "utf8");
}

test("a reference filters on entry and exports every match across pages", async ({
  page,
  context,
  browserName,
}) => {
  if (browserName === "chromium")
    await context.grantPermissions(["clipboard-write", "clipboard-read"]);
  await page.goto("/en/tools/reference/country-code-reference");
  const input = page.locator("#panel-input").getByRole("searchbox");
  const out = page.locator("#panel-output");
  const items = out.getByRole("listitem");
  await expect(items.first()).toContainText("United States");
  await out.getByRole("button", { name: "Next", exact: true }).click();
  await expect(out).toContainText("13–24");
  await out.getByRole("button", { name: "JSON array" }).click();
  const all: unknown = JSON.parse(await download(page, ".json"));
  expect(Array.isArray(all) && all.length).toBeGreaterThan(50);
  await out.getByRole("button", { name: "List", exact: true }).click();
  await input.fill(" in ");
  await expect(items.first()).toContainText("India");
  await expect(input).toBeFocused();
  await input.fill("+81");
  await expect(items.first()).toContainText("Japan");
  await expect(items).toHaveCount(1);
  await input.press("Enter");
  await expect(out).toBeFocused();
  const code = out.getByRole("button", { name: /Copy Alpha-3 · JPN/ });
  await code.press("Enter");
  if (browserName === "chromium")
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toBe("JPN");
  expect(await download(page, ".txt")).toContain("Japan");
  await out.getByRole("button", { name: "JSON array" }).click();
  expect(JSON.parse(await download(page, ".json"))).toEqual([
    { name: "Japan", alpha2: "JP", alpha3: "JPN", dialCode: "+81" },
  ]);
  await input.fill("absent-query-8675309");
  await expect(out.locator(".view-lines")).toContainText("[]");
  await out.getByRole("button", { name: "List", exact: true }).click();
  await expect(out).toContainText("No matches in this list");
  expect(
    await page.evaluate(
      () => JSON.stringify(localStorage) + JSON.stringify(sessionStorage)
    )
  ).not.toContain("absent-query-8675309");
  await out.getByRole("button", { name: "Reset to defaults" }).click();
  await expect(input).toHaveValue("");
  await expect(items.first()).toContainText("United States");
});

test("a 320px lookup keeps categories usable and accepts literal emoji and code points", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/en/tools/reference/emoji-reference");
  const out = page.locator("#panel-output");
  const input = page.locator("#panel-input input");
  await page.getByRole("button", { name: "Load sample data" }).click();
  await expect(out.getByRole("listitem")).toHaveCount(2);
  await input.fill("U+1F680");
  await expect(out.getByRole("listitem")).toContainText("🚀");
  await input.fill("❤");
  await expect(out.getByRole("listitem")).toContainText("U+2764 U+FE0F");
  await page
    .locator("#panel-input")
    .getByRole("button", { name: "Clear", exact: true })
    .click();
  await expect(input).toBeFocused();
  const select = page.locator(".compact-choice > button");
  await select.click();
  await page.getByRole("option", { name: "Animals", exact: true }).click();
  await expect(out.getByRole("listitem")).toHaveCount(9);
  expect(
    await select.evaluate((el) => el.getBoundingClientRect().width)
  ).toBeGreaterThan(100);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});

test("the complete HTML entity list agrees with the browser's decoder", async ({
  page,
}) => {
  await page.goto("/en/tools/misc/html-entity-reference");
  const out = page.locator("#panel-output");
  const filter = page.locator("#panel-input input");
  await filter.fill("★");
  await expect(out.getByRole("listitem")).toContainText("&starf;");
  await filter.fill("");
  await expect(
    out.getByRole("button", { name: "Next", exact: true })
  ).toBeVisible();
  await out.getByRole("button", { name: "JSON array" }).click();
  const entries = JSON.parse(await download(page, ".json")) as Array<{
    entity: string;
    decimal: string;
    character: string;
    unicode: string;
  }>;
  expect(entries.length).toBeGreaterThan(45);
  const problems = await page.evaluate((rows) => {
    const textarea = document.createElement("textarea");
    const decode = (ref: string): string => {
      textarea.innerHTML = ref;
      return textarea.value;
    };
    return rows.filter(
      ({ entity, decimal, character, unicode }) =>
        decode(entity) !== character ||
        decode(decimal) !== character ||
        String.fromCodePoint(parseInt(unicode.slice(2), 16)) !== character
    );
  }, entries);
  expect(problems).toEqual([]);
});

test("reference samples apply the corresponding app, asset, language, currency and header filters", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 780 });
  for (const [slug, text] of [
    ["reference/keyboard-shortcuts-reference", "Cmd+Shift+F"],
    ["misc/mime-type-reference", "image/png"],
    ["reference/language-code-reference", "Spanish"],
    ["reference/currency-code-reference", "EUR"],
    ["network/http-headers-reference", "Strict-Transport-Security"],
  ]) {
    await page.goto("/en/tools/" + slug);
    await page.getByRole("button", { name: "Load sample data" }).click();
    await expect(page.locator("#panel-output").getByRole("list")).toContainText(
      text!
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBe(375);
  }
});
