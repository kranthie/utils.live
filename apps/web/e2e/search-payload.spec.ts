import { test, expect } from "./browser-test";

test("a cold tool opens search immediately, preserves a query through retry and reuses the catalog", async ({
  page,
}) => {
  let requests = 0;
  let release: () => void;
  const delayed = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/en/search-index.json", async (route) => {
    requests++;
    if (requests === 1) {
      await delayed;
      await route.fulfill({ status: 503, body: "" });
    } else {
      await route.continue();
    }
  });
  await page.goto("/en/tools/json/to-csv");
  await expect(
    page.getByRole("button", { name: "Search tools", exact: true })
  ).toBeVisible();
  expect(requests).toBe(0);

  await page.keyboard.press("Control+k");
  const dialog = page.getByRole("dialog", { name: "Search tools" });
  const input = dialog.getByRole("combobox");
  await expect(input).toBeFocused();
  await input.fill("extract a field from JSON");
  await expect(dialog.getByText("Loading tools…")).toBeVisible();
  await expect(
    dialog.getByText("No tools found.", { exact: true })
  ).toHaveCount(0);
  // Simulate a disconnected tab. Neither the catalog nor the secondary
  // script can load. A retry should use the original query and regain focus.
  const chunks = "**/_next/static/chunks/*.js*";
  await page.route(chunks, (route) => route.abort());
  release!();

  const retry = dialog.getByRole("button", { name: "Retry" });
  await expect(retry).toBeVisible();
  await input.press("Tab");
  await expect(retry).toBeFocused();
  await page.unroute(chunks);
  await retry.press("Enter");
  await expect(input).toBeFocused();
  await expect(input).toHaveValue("extract a field from JSON");
  await expect(dialog.getByRole("option").first()).toContainText(
    "JSON Path Query"
  );
  await input.press("Enter");
  await expect(page).toHaveURL(/\/en\/tools\/json\/path-query\/?$/);
  await page.keyboard.press("Control+k");
  await input.fill("next cron run");
  await expect(dialog.getByRole("option").first()).toContainText(
    "Cron Next Runs"
  );
  expect(requests).toBe(2);
});

test("the production tool document and navigation data stay within the shared payload budget", async ({
  request,
}) => {
  const route = "/en/tools/json/to-csv";
  const html = await request.get(route);
  expect(html.ok()).toBe(true);
  const content = await html.text();
  expect(content).not.toContain('"toolMeta');
  if (
    process.env.PLAYWRIGHT_STATIC_EXPORT ||
    new URL(html.url()).protocol === "https:"
  ) {
    const navigation = await request.get(route + ".txt", {
      headers: { RSC: "1" },
    });
    expect(navigation.ok()).toBe(true);
    const data = await navigation.text();
    expect(data).not.toContain('"toolMeta":{');
    expect(Buffer.byteLength(content)).toBeLessThan(220_000);
    expect(Buffer.byteLength(data)).toBeLessThan(100_000);
  }
});
