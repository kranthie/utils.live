import { expect, test } from "@playwright/test";

test("pinned shortcuts persist by ID, remain keyboard accessible and support tools outside the initial list", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/en");
  const quick = page.getByRole("region", { name: "Quick access" });
  const results = page.locator("#home-tool-results");
  const pin = results.getByRole("button", {
    name: "Pin Regex Tester",
    exact: true,
  });
  await expect(pin).toBeEnabled();
  await pin.press("Enter");
  await expect(
    results.getByRole("button", { name: "Unpin Regex Tester" })
  ).toBeFocused();
  await quick.getByRole("button", { name: "Unpin Regex Tester" }).click();
  await expect(pin).toBeVisible();
  const search = page.getByRole("searchbox");
  await search.fill("convert spreadsheet rows to JSON");
  await results
    .getByRole("button", { name: "Pin CSV to JSON", exact: true })
    .click();
  await search.press("Escape");
  const csv = quick.getByRole("link", { name: "CSV to JSON", exact: true });
  await expect(csv).toHaveAttribute("href", "/en/tools/csv/to-json");
  await page.reload();
  await expect(csv).toBeVisible();
  expect(
    await page.evaluate(
      () =>
        JSON.parse(
          localStorage.getItem("utils.live:pinned-tools") ?? "null"
        ) as string[]
    )
  ).toEqual([
    "json/formatter",
    "math/prime-factorization",
    "datetime/unix-timestamp",
    "identifiers/uuid-v4-generator",
    "csv/to-json",
  ]);
  await quick.getByRole("button", { name: "Unpin CSV to JSON" }).click();
  await expect(csv).toHaveCount(0);
  await page.reload();
  await expect(quick.getByRole("link")).toHaveCount(4);
});

test("homepage category filters and list view keep the same tool links", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1200, height: 800 });
  await page.goto("/en");
  const explore = page.getByRole("region", { name: "Explore tools" });
  const rows = explore.locator("[data-home-tool]");
  await expect(rows).toHaveCount(12);
  await explore
    .getByRole("combobox", { name: "Categories" })
    .selectOption("json");
  await expect(rows.first()).toHaveAttribute(
    "href",
    "/en/tools/json/formatter"
  );
  await explore.getByRole("button", { name: "Show more tools" }).click();
  await expect(rows).toHaveCount(24);
  await explore.getByRole("button", { name: "List view" }).click();
  await expect(
    explore.getByRole("button", { name: "List view" })
  ).toHaveAttribute("aria-pressed", "true");
  await expect(rows).toHaveCount(24);
  for (const href of await rows.evaluateAll((links) =>
    links.map((link) => link.getAttribute("href"))
  ))
    expect(href).toMatch(/^\/en\/tools\/json\//);
  await explore.getByRole("combobox", { name: "Categories" }).selectOption("");
  await expect(rows).toHaveCount(12);
  await expect(rows.first()).toHaveAttribute(
    "href",
    "/en/tools/regex/regex-tester"
  );
});

test("pinned shortcuts can be added and removed on a direct tool visit", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/en/tools/json/to-csv");
  const pin = page.getByRole("button", {
    name: "Pin JSON to CSV",
    exact: true,
  });
  const unpin = page.getByRole("button", {
    name: "Unpin JSON to CSV",
    exact: true,
  });
  await expect(pin).toBeEnabled();
  await pin.click();
  await expect(unpin).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
  await page.goto("/en");
  const quick = page.getByRole("region", { name: "Quick access" });
  await expect(
    quick.getByRole("button", { name: "Unpin JSON to CSV" })
  ).toBeVisible();
  await quick.getByRole("link", { name: "JSON to CSV", exact: true }).click();
  await expect(page).toHaveURL(/\/en\/tools\/json\/to-csv$/);
  await unpin.click();
  await expect(pin).toHaveAttribute("aria-pressed", "false");
  await page.reload();
  await expect(pin).toBeEnabled();
  await expect(pin).toHaveAttribute("aria-pressed", "false");
});
