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
