import { expect, test, searchShortcut } from "./browser-test";
import { inputEditor } from "./input-editor";

for (const source of ["home", "palette"] as const) {
  test(`a retired search script offers a clean tab without losing the ${source} draft`, async ({
    page,
  }) => {
    const tool = source === "palette";
    const path =
      (tool ? "/en/tools/json/formatter" : "/en") + "?test=old#context";
    await page.setViewportSize({ width: 320, height: 805 });
    await page.goto(path);
    await expect(page.locator("#startup-notice[data-ready]")).toBeAttached();
    const lines = inputEditor(page).locator(".view-lines");
    if (tool) {
      await lines.click();
      await page.keyboard.insertText('{"sample":"draft-481"}');
      await expect(
        page.locator("#panel-output .output-status-success")
      ).toBeVisible();
    }

    // The old document still gets the catalog, but its lazy search script
    // is gone. Leave the newly opened document's asset requests unaffected.
    let missing = 0;
    await page.route("**/_next/static/chunks/*.js*", (route) => {
      missing++;
      return route.fulfill({
        status: 404,
        contentType: "text/plain",
        body: "Missing",
      });
    });
    const catalog = page.waitForResponse("**/en/search-index.json");
    if (tool)
      await page.getByRole("button", { name: "Search", exact: true }).click();
    const scope = tool
      ? page.getByRole("dialog", { name: "Search tools" })
      : page.locator(".home-toolbox");
    const query = scope.getByRole(tool ? "combobox" : "searchbox");
    await query.fill("search-481");
    expect((await catalog).status()).toBe(200);
    const retry = scope.getByRole("button", { name: "Retry" });
    await expect(retry).toBeVisible();
    await expect(scope.getByRole("alert")).toBeVisible();
    if (tool) await expect(scope.getByRole("listbox")).toHaveCount(0);
    expect(missing).toBeGreaterThan(0);
    const fresh = scope.getByRole("link", { name: "Open fresh tab" });
    await expect(fresh).toHaveAttribute("href", "/en");
    await expect(fresh).toHaveAttribute("target", "_blank");
    await expect(fresh).toHaveAttribute("rel", "noopener noreferrer");
    const popup = page.waitForEvent("popup");
    await fresh.press("Enter");
    const tab = await popup;
    await expect(tab).toHaveURL(new URL("/en", page.url()).href);
    expect(
      await tab.evaluate(() => [!!window.opener, document.referrer])
    ).toEqual([false, ""]);
    const next = tab.getByRole("searchbox", { name: "Search developer tools" });
    await expect(next).toHaveValue("");
    await next.fill("pretty print JSON");
    await expect(
      tab.locator("#home-tool-results a[data-home-tool]").first()
    ).toHaveAttribute("href", "/en/tools/json/formatter");
    await tab.close();
    await expect(page).toHaveURL(path);
    await expect(query).toHaveValue("search-481");
    if (tool) {
      await query.press("Escape");
      await expect(lines).toContainText("draft-481");
    }
    expect(
      await page.evaluate(() =>
        /(?:search|draft)-481/.test(JSON.stringify(localStorage))
      )
    ).toBe(false);
  });
}

test("the palette exposes a listbox only when there are options", async ({
  page,
}) => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/en/search-index.json", async (route) => {
    await pending;
    await route.continue();
  });
  await page.goto("/en");
  await expect(page.locator("#startup-notice[data-ready]")).toBeAttached();
  await page.keyboard.press(await searchShortcut(page));
  const dialog = page.getByRole("dialog", { name: "Search tools" });
  const input = dialog.getByRole("combobox");
  const list = dialog.getByRole("listbox");
  try {
    await input.fill("zzzznonexistent-tool");
    await expect(dialog.getByRole("status")).toBeVisible();
    await expect(list).toHaveCount(0);
  } finally {
    release();
  }
  await expect(
    dialog.getByText("No tools found.", { exact: true })
  ).toBeVisible();
  await expect(list).toHaveCount(0);
  await input.fill("pretty print JSON");
  await expect(list.getByRole("option").first()).toContainText(
    "JSON Formatter"
  );
});

for (const scenario of [
  "empty",
  "broken entries",
  "connection lost",
  "late",
] as const) {
  test(
    "search keeps the home page and palette usable when the catalog is disrupted (" +
      scenario +
      ")",
    async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 805 });
      const errors: string[] = [];
      page.on("pageerror", (error) => errors.push(error.message));
      let pending!: () => void;
      const hold = new Promise<void>((resolve) => {
        pending = resolve;
      });
      let requests = 0;
      await page.route("**/en/search-index.json", async (route) => {
        requests++;
        if (scenario === "connection lost") return route.abort();
        if (scenario === "late") {
          await hold;
          // The browser cancels an outstanding response at the timeout.
          return route.abort().catch(() => undefined);
        }
        return route.fulfill({
          json:
            scenario === "empty"
              ? { tools: [], categories: [] }
              : { tools: [null], categories: [{}] },
        });
      });
      try {
        await page.goto("/en");
        const input = page.getByRole("searchbox", {
          name: "Search developer tools",
        });
        await input.fill("pretty print JSON");
        await expect(
          page.locator("#home-tool-results a[data-home-tool]").first()
        ).toHaveAttribute("href", "/en/tools/json/formatter", {
          timeout: 12000,
        });
        await expect(input).toHaveValue("pretty print JSON");
        await expect(input).toBeFocused();
        await input.press(await searchShortcut(page));
        const palette = page.getByRole("dialog", { name: "Search tools" });
        await palette.getByRole("combobox").fill("next cron run");
        await expect(palette.getByRole("option").first()).toContainText(
          "Cron Next Runs"
        );
        expect(requests).toBe(1);
        expect(errors).toEqual([]);
      } finally {
        pending();
      }
    }
  );
}
