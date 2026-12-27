import { expect, test } from "@playwright/test";

test.use({ javaScriptEnabled: false });

test("related tools link to the next task even across categories", async ({
  page,
}) => {
  await page.goto("/en/tools/datetime/vcard-generator");
  const qr = page.locator('main a[href="/en/tools/diagram/vcard-qr-code"]');
  await expect(qr).toBeVisible();
  await qr.click();
  await expect(page).toHaveURL(/\/en\/tools\/diagram\/vcard-qr-code$/);
  await expect(page.locator("main h1")).toBeVisible();
});

test("visitors can follow directory links and read guides before hydration", async ({
  page,
}) => {
  await page.goto("/en/tools");
  await page.locator('main a[href="/en/tools/json"]').click();
  await expect(
    page.locator('main a[href="/en/tools/json/formatter"]').first()
  ).toBeVisible();
  await page.goto("/en/blog/sha256-hash-generator-guide");
  await expect(page.locator("main h1")).toBeVisible();
  await expect(page.locator("main .guide-prose p").first()).toBeVisible();
});

test("tool examples are readable from the exported page without JavaScript", async ({
  page,
}) => {
  await page.goto("/en/tools/json/path-query");
  const example = page.getByRole("tabpanel", { name: "Nested Property" });
  const snippets = example.locator("pre > code");
  await expect(snippets.first()).toBeVisible();
  expect(await snippets.allTextContents()).toEqual([
    '{"user":{"name":"Alice","address":{"city":"Portland","zip":"97201"}}}',
    '"Portland"',
    JSON.stringify({ query: "user.address.city" }, null, 2),
  ]);

  await page.goto("/en/tools/encoding/html-entity-encode");
  const html = page.getByRole("tabpanel", { name: "Script Tag" });
  await expect(html.locator("pre > code")).toHaveText([
    '<script>alert("xss")</script>',
    "&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;",
  ]);
});
