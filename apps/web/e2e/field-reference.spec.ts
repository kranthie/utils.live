import { expect, test, type Locator } from "./browser-test";

async function croppedFields(docs: Locator): Promise<(string | undefined)[]> {
  return docs.evaluate((node) =>
    [node, ...node.querySelectorAll("dt,dd,summary")]
      .filter((el) => el.scrollWidth > el.clientWidth + 1)
      .map((el) => el.textContent?.slice(0, 25))
  );
}
test.describe("exported field reference", () => {
  test.use({ javaScriptEnabled: false });
  test("long alphabets and URL lists wrap safely on small screens", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    for (const id of [
      "identifiers/nanoid-generator",
      "web/sitemap-generator",
    ]) {
      await page.goto("/en/tools/" + id);
      const docs = page.locator(".field-reference");
      const fields = docs.locator("details").first();
      if ((await fields.getAttribute("open")) === null)
        await fields.locator(":scope > summary").click();
      await expect(fields.locator(".field-limits code").first()).toBeVisible();
      expect(await croppedFields(docs), id).toEqual([]);
    }
  });

  test("default values, limits and a plain output description are available in the HTML", async ({
    page,
  }) => {
    await page.goto("/en/tools/json/formatter");
    const docs = page.locator(".field-reference");
    await expect(docs).toContainText("string · Required");
    await expect(docs.locator(".field-limits code")).toHaveText([
      "2",
      "0 – 8",
      "false",
    ]);
    await expect(docs.locator(".field-output p")).toHaveText(
      "Formatted JSON string"
    );
    await page.goto("/en/tools/regex/regex-tester");
    await expect(docs).toContainText(String.raw`\A, \Z and \z`);
    await expect(
      docs.locator(".field-limits code").filter({ hasText: String.raw`\w+` })
    ).toHaveText(String.raw`\w+`);
  });

  test("keyboard users can inspect optional report fields and lists of values", async ({
    page,
  }) => {
    await page.goto("/en/tools/json/validator");
    const docs = page.locator(".field-reference");
    const report = docs.locator("summary").filter({ hasText: "Output fields" });
    const error = docs.locator("dt").filter({ hasText: "error" }).first();
    await expect(error).toBeHidden();
    await report.press("Enter");
    await expect(error).toBeVisible();
    await expect(error).toContainText("Optional");
    await report.press("Space");
    await expect(error).toBeHidden();
    await page.goto("/en/tools/network/curl-builder");
    await docs
      .locator("summary")
      .filter({ hasText: "Input fields" })
      .press("Enter");
    await docs
      .locator("summary")
      .filter({ hasText: "Allowed values" })
      .first()
      .press("Enter");
    await expect(docs.getByText("PATCH", { exact: true })).toBeVisible();
  });
});

for (const colorScheme of ["light", "dark"] as const) {
  test(
    "nested list keys fit a narrow screen in " +
      colorScheme +
      " mode without disclosing draft data",
    async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 800 });
      await page.emulateMedia({ colorScheme });
      await page.goto("/en/tools/feeds/rss-generator");
      const title = page.locator("#gen-title");
      await title.fill("Local unpublished article");
      const docs = page.locator(".field-reference");
      await docs.locator("summary").filter({ hasText: "Input fields" }).click();
      await docs
        .locator("summary")
        .filter({ hasText: "Nested fields" })
        .first()
        .click();
      await expect(
        docs.getByText("items[].title", { exact: true })
      ).toBeVisible();
      await expect(docs).toContainText("My Feed");
      await expect(docs).not.toContainText("Local unpublished article");
      await expect(title).toHaveValue("Local unpublished article");
      const clipped = await croppedFields(docs);
      expect(clipped).toEqual([]);
    }
  );
}
