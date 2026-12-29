import axe from "axe-core";
import { test, expect } from "./browser-test";

const unknown = "/en/tools/json/sample-missing-tool";
const title = "Page not found";

test.describe("Without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("missing pages still offer working paths into the site", async ({
    page,
  }) => {
    expect((await page.goto(unknown))?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: title })).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/
    );
    await expect(
      page.getByRole("link", { name: "Search all tools" })
    ).toHaveAttribute("href", "/en/tools");
    await expect(page.getByRole("link", { name: "Guides" })).toHaveAttribute(
      "href",
      "/en/blog"
    );
    await expect(page.locator('meta[name="referrer"]')).toHaveAttribute(
      "content",
      "no-referrer"
    );
    const next = page.waitForRequest("**/en/tools/json/formatter");
    await page.getByRole("link", { name: "JSON Formatter" }).click();
    expect(await (await next).headerValue("referer")).toBeNull();
    await expect(page).toHaveURL(/\/en\/tools\/json\/formatter$/);
  });
});

for (const [theme, width] of [
  ["dark", 320],
  ["light", 1366],
] as const) {
  test.describe("Missing pages · " + theme, () => {
    test.use({ viewport: { width, height: 850 }, colorScheme: theme });
    test("help the visitor find a tool by keyboard", async ({
      page,
      baseURL,
    }) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      expect((await page.goto(unknown))?.status()).toBe(404);
      const field = page.getByRole("searchbox", { name: "Search all tools" });
      await expect(field).toBeVisible();
      await expect(page.locator("html")).toHaveClass(
        new RegExp("\\b" + theme + "\\b")
      );
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth
        )
      ).toBeLessThanOrEqual(1);
      if (
        baseURL &&
        ["127.0.0.1", "localhost"].includes(new URL(baseURL).hostname)
      ) {
        await page.addScriptTag({ content: axe.source });
        const failures = await page.evaluate(async () => {
          const api = (window as Window & { axe?: typeof axe }).axe;
          if (!api) throw new Error("The local axe script did not load.");
          const report = await api.run(document, {
            runOnly: {
              type: "tag",
              values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
            },
          });
          return report.violations.map(({ id, nodes }) => [id, nodes[0]?.html]);
        });
        expect(failures).toEqual([]);
      }
      await field.fill("zzzzzzzzz");
      await expect(
        page.getByRole("heading", { name: "No tools found." })
      ).toBeVisible();
      await field.press("Escape");
      await expect(
        page.getByRole("heading", { name: "Popular tools" })
      ).toBeVisible();
      await field.fill("JSON Formatter");
      await expect(
        page.getByRole("link", { name: "JSON Formatter", exact: true })
      ).toBeVisible();
      await field.press("ArrowDown");
      await expect(
        page.getByRole("link", { name: "JSON Formatter", exact: true })
      ).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page).toHaveURL(/\/en\/tools\/json\/formatter$/);
      expect(errors).toEqual([]);
    });
  });
}

// Reproduce a press of Enter during the first catalog download without a timer.
for (const cancel of [true, false]) {
  test(
    cancel
      ? "escape cancels a pending search"
      : "the first search accepts Enter while the list loads",
    async ({ page }) => {
      let resume!: () => void;
      const waiting = new Promise<void>((resolve) => {
        resume = resolve;
      });
      await page.route("**/en/search-index.json", async (route) => {
        await waiting;
        await route.continue();
      });
      await page.goto(unknown);
      const field = page.getByRole("searchbox", { name: "Search all tools" });
      const request = page.waitForRequest("**/en/search-index.json");
      await field.fill("JSON Formatter");
      await request;
      await field.press("Enter");
      if (cancel) {
        await field.press("Escape");
        await field.fill("Unix timestamp");
      }
      resume();
      if (!cancel) {
        await expect(page).toHaveURL(/\/en\/tools\/json\/formatter$/);
        return;
      }
      await expect(
        page.getByRole("link", { name: /Unix Timestamp Converter/ })
      ).toBeVisible();
      await expect(page).toHaveURL(new RegExp(unknown + "$"));
      await expect(field).toBeFocused();
    }
  );
}
