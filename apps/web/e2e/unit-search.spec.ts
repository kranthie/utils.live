import { test, expect, searchShortcut, type Page } from "./browser-test";

test.beforeEach(async ({ page }) => {
  await page.route("**/api/search-outcome/**", (route) =>
    route.fulfill({ status: 204 })
  );
});

async function command(
  page: Page,
  term: string,
  display: string
): Promise<void> {
  await page.keyboard.press(await searchShortcut(page));
  const palette = page.getByRole("dialog", { name: "Search tools" });
  await palette.getByRole("combobox").fill(term);
  const first = palette.getByRole("option").first();
  await expect(first).toContainText(display);
  await palette.getByRole("combobox").press("Enter");
  await expect(palette).not.toBeVisible();
}
test("Enter opens a conversion without putting the quantity in navigation or preferences", async ({
  page,
}) => {
  const amount = "8172.625";
  const sent: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes(amount) || r.postData()?.includes(amount))
      sent.push(new URL(r.url()).pathname);
  });
  await page.goto("/en");
  const search = page.getByRole("searchbox", {
    name: "Search developer tools",
  });
  await search.fill(amount + " MiB to GB");
  const first = page.locator("#home-tool-results a[data-home-tool]").first();
  await expect(first).toContainText(amount + " MiB → GB");
  await expect(first).toHaveAttribute(
    "href",
    "/en/tools/math/data-size-converter"
  );
  await search.press("Enter");
  await expect(page.locator("#unit-amount")).toHaveValue(amount);
  await expect(page.getByTestId("unit-number")).toHaveText("8.569618432");
  await expect(page).toHaveURL(/\/en\/tools\/math\/data-size-converter$/);
  const storage = await page.evaluate(() =>
    JSON.stringify([localStorage, sessionStorage])
  );
  expect(storage).not.toContain(amount);
  expect(sent).toEqual([]);
  await page.reload();
  await expect(page.locator("#unit-amount")).toHaveValue("");
  await expect(page.locator("#unit-from")).toContainText("Megabytes");
});

test("the command palette handles a denied index, same-tool drafts and switches without a quantity", async ({
  page,
}) => {
  await page.route("**/en/search-index.json", async (r) =>
    r.fulfill({ status: 403, body: "Forbidden" })
  );
  await page.goto("/en/tools/json/formatter");
  await expect(page.locator("#startup-notice[data-ready]")).toBeAttached();
  await command(page, "32 F to C", "32 °F → °C");
  const amount = page.locator("#unit-amount");
  const output = page.getByTestId("unit-number");
  await expect(output).toHaveText("0");
  await amount.fill("50");
  await expect(output).toHaveText("10");
  await command(page, "100 C to F", "100 °C → °F");
  const prompt = page.getByRole("dialog", { name: "Replace current input?" });
  await prompt.getByRole("button", { name: "Keep editing" }).click();
  await expect(amount).toHaveValue("50");
  await expect(output).toHaveText("10");
  await command(page, "100 C to F", "100 °C → °F");
  await prompt.getByRole("button", { name: "Calculate" }).click();
  await expect(output).toHaveText("212");
  await command(page, "Celsius to Kelvin", "°C → K");
  await expect(amount).toHaveValue("100");
  await expect(output).toHaveText("373.15");
  await command(page, "ms to ns", "ms → ns");
  await expect(amount).toHaveValue("");
  await expect(page.locator("#unit-to")).toContainText("Nanoseconds");
});

for (const path of ["/en/tools", "/en/tools/math"]) {
  test(
    "open a conversion from " + path + " without losing the query",
    async ({ page }) => {
      await page.goto(path);
      await expect(page.locator("#startup-notice[data-ready]")).toBeAttached();
      await page
        .getByRole("main")
        .getByRole("searchbox", { name: /Search (all )?tools/ })
        .fill("127 cm to m");
      const link = page.getByRole("link", {
        name: /Length Converter.*127 cm → m/i,
      });
      await expect(link).toHaveAttribute(
        "href",
        "/en/tools/math/length-converter"
      );
      await link.click();
      await expect(page.locator("#unit-amount")).toHaveValue("127");
      await expect(page.getByTestId("unit-number")).toHaveText("1.27");
      await expect(page).toHaveURL(/\/en\/tools\/math\/length-converter$/);
    }
  );
}
