import { expect, test, searchShortcut } from "./browser-test";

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
