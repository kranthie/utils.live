import { expect, test } from "@playwright/test";

test("the guide index links every article directly and opens its tool on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const response = await page.goto("/en/blog");
  const html = await response!.text();
  const links = new Set(
    Array.from(
      html.matchAll(/<a\b[^>]*\bhref="(\/en\/blog\/[^"]+)"/g),
      (match) => match[1]
    )
  );
  expect(links.size).toBeGreaterThanOrEqual(15);
  expect(html).not.toContain("## What Are Regular Expressions?");

  const main = page.getByRole("main");
  await expect(main.getByRole("article")).toHaveCount(links.size);
  await expect(main.getByRole("link").first()).toBeInViewport();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );

  // This guide used to be behind the client-side Load more button.
  const guide = main.getByRole("link", { name: /^Regex Tester/ });
  await expect(guide).toHaveAttribute("href", "/en/blog/regex-tester-guide");
  await guide.click();
  await expect(
    main.getByRole("heading", { level: 1, name: /^Regex Tester/ })
  ).toBeVisible();
  const tool = main.getByRole("link", { name: "Regex Tester", exact: true });
  await expect(tool).toHaveAttribute("href", "/en/tools/regex/regex-tester");
  await tool.click();
  await expect(page).toHaveURL(/\/en\/tools\/regex\/regex-tester\/?$/);
  await expect(
    main.getByRole("heading", { level: 1, name: "Regex Tester", exact: true })
  ).toBeVisible();

  const back = main
    .getByRole("region", { name: "Guides" })
    .getByRole("link", { name: /^Regex Tester/ });
  await expect(back).toHaveAttribute("href", "/en/blog/regex-tester-guide");
  await back.click();
  await expect(page).toHaveURL(/\/en\/blog\/regex-tester-guide\/?$/);
});

test("guide text follows a manually selected theme and switches back without reloading", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "light", reducedMotion: "reduce" });
  await page.goto("/en/blog/json-formatter-validator-guide");
  const article = page.locator("main .prose");
  await expect(article.getByRole("heading").first()).toBeVisible();

  for (const theme of ["Dark", "Light"]) {
    await page.getByRole("button", { name: "Toggle theme" }).first().click();
    await page.getByRole("menuitem", { name: theme, exact: true }).click();
    await expect(page.locator("html")).toHaveClass(
      new RegExp(theme.toLowerCase())
    );
    const colors = await article.evaluate((element) => {
      const color = (selector: string, pseudo?: string): string => {
        const node = element.querySelector(selector);
        if (!node) throw new Error(`Missing guide content ${selector}`);
        return getComputedStyle(node, pseudo).color;
      };
      return {
        foreground: getComputedStyle(document.body).color,
        text: ["p", "h2", "strong", "li", "p code", "pre code", "th", "td"].map(
          (selector) => color(selector)
        ),
        link: color("a"),
        marker: color("ul li", "::marker"),
        primary: getComputedStyle(
          document.querySelector("main header .text-primary")!
        ).color,
        muted: getComputedStyle(document.querySelector("main header p")!).color,
      };
    });
    for (const color of colors.text) expect(color).toBe(colors.foreground);
    expect(colors.link).toBe(colors.primary);
    expect(colors.marker).toBe(colors.muted);
  }
});

test("guide tables keep long method names within the phone viewport", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/en/blog/url-encoder-decoder-guide");
  const table = page
    .getByRole("table")
    .filter({ hasText: "URI.encode_www_form_component()" });
  await expect(table).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
  // Long API names remain intact and can be scrolled into view locally.
  const method = table
    .getByRole("cell")
    .filter({ hasText: "URI.decode_www_form_component()" });
  await method.scrollIntoViewIfNeeded();
  await expect(method).toBeInViewport();
  expect(
    await table.evaluate((node) => (node.parentElement?.scrollLeft ?? 0) > 0)
  ).toBe(true);
});
