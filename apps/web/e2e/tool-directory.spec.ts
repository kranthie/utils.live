import { expect, test } from "@playwright/test";

test("directory search keeps results in view on phones and resets filters on edit", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.goto("/en/tools?q=json");
  const main = page.getByRole("main");
  const field = main.getByRole("searchbox", { name: "Search all tools" });
  const category = main.getByRole("combobox", {
    name: "Filter results by category",
  });
  const results = main.locator("section").getByRole("link");
  await expect(field).toHaveValue("json");
  await expect(results.first()).toBeInViewport({ ratio: 1 });
  await expect(category).toBeInViewport({ ratio: 1 });
  await expect(main).not.toContainText("Free online JSON diff tool");
  await category.selectOption("json");
  await expect(
    main.getByRole("heading", { name: /in JSON Tools/ })
  ).toBeVisible();
  await expect(results.first()).toHaveAttribute("href", /^\/en\/tools\/json\//);

  // The first edit removes the linked query while typing continues.
  await field.selectText();
  await field.pressSequentially("remove photo location");
  await expect(field).toHaveValue("remove photo location");
  await expect(results.first()).toHaveAttribute(
    "href",
    "/en/tools/image/exif-remover"
  );
  await expect(page).toHaveURL(/\/en\/tools\/?$/);
  await field.fill("json");
  // Results use a deferred query. The old category can already be empty
  // while its count still belongs to the photo search.
  await expect(
    main.getByRole("heading", { name: /results for "json"$/ })
  ).toBeVisible();
  await expect(category).toHaveValue("");
  const all = await category.locator('option[value=""]').textContent();
  const total = Number(all?.match(/\d+/)?.[0]);
  const expand = main.locator("summary");
  await expect(expand).toContainText("more results");
  await expand.press("Enter");
  await expect(results).toHaveCount(total);
  await expand.press("Enter");
  await expect(expand).toContainText("more results");
  await main.getByRole("button", { name: "Clear search" }).click();
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("");
  await expect(
    main.getByRole("heading", { name: "Browse by Category" })
  ).toBeVisible();
});

test("directory search recovers from empty results without sending typed terms", async ({
  page,
}) => {
  const term = "zzzdirectorylocalonly".repeat(5);
  const disclosed: string[] = [];
  page.on("request", (request) => {
    if (request.url().includes(term) || request.postData()?.includes(term)) {
      disclosed.push(request.url());
    }
  });
  await page.goto("/en/tools");
  const main = page.getByRole("main");
  const field = main.getByRole("searchbox", { name: "Search all tools" });
  await field.fill(term);
  await expect(
    main.getByRole("heading", { name: /0 results for/ })
  ).toBeVisible();
  await expect(page).toHaveURL(/\/en\/tools\/?$/);
  await expect
    .poll(() => main.evaluate((el) => el.scrollWidth <= el.clientWidth))
    .toBe(true);
  await main.getByRole("button", { name: "Clear and browse tools" }).click();
  await expect(field).toBeFocused();
  await expect(field).toHaveValue("");
  await expect(
    main.getByRole("button", { name: "Featured", pressed: true })
  ).toBeVisible();
  await field.fill("json to csv");
  await expect(
    main.locator("section").getByRole("link").first()
  ).toHaveAttribute("href", "/en/tools/json/to-csv");
  await field.press("Escape");
  await expect(field).toHaveValue("");
  expect(disclosed).toEqual([]);
});
