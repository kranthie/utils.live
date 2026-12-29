import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { SearchIndex } from "@/lib/search-data";
import { test, expect } from "./browser-test";
import { isolateClipboard } from "./clipboard";

// The small cross-browser suite exercises loading, copying, navigation and
// clipboard denial. This opt-in pass opens every anchor in the local export.
if (process.env.EXAMPLE_LINK_AUDIT === "1") {
  test.use({ viewport: { width: 320, height: 780 }, colorScheme: "dark" });
  const root = resolve(__dirname, "../out");
  const index = JSON.parse(
    readFileSync(root + "/en/search-index.json", "utf8")
  ) as SearchIndex;
  for (const { id } of index.tools) {
    const path = "/en/tools/" + id;
    const html = readFileSync(root + path + ".html", "utf8");
    const anchors = Array.from(
      html.matchAll(/id="(example-[^"]+)"/g),
      (match) => match[1]!
    );
    if (!anchors.length) throw new Error("Missing example links on " + path);
    for (const [position, anchor] of anchors.entries()) {
      const hash = "#" + encodeURIComponent(anchor);
      test(path + hash, async ({ page, context, baseURL }) => {
        if (
          !baseURL ||
          !["127.0.0.1", "localhost"].includes(new URL(baseURL).hostname)
        ) {
          throw new Error("This audit runs on a local server.");
        }
        await isolateClipboard(context);
        await page.emulateMedia({ reducedMotion: "reduce" });
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));
        await page.goto(path + "?test=private" + hash, {
          waitUntil: "domcontentloaded",
        });
        await expect(
          page.locator("#startup-notice[data-ready]")
        ).toBeAttached();
        const examples = page.locator("section[aria-labelledby=examples]");
        const tab = examples.getByRole("tab").nth(position);
        await expect(tab).toHaveAttribute("aria-selected", "true");
        await expect(tab).toBeInViewport();
        const back = examples.locator('a[href="#workspace"]');
        await expect(back).toBeInViewport();
        await expect
          .poll(() => back.evaluate((node) => node.getBoundingClientRect().top))
          .toBeGreaterThanOrEqual(54);
        const copy = examples
          .getByRole("tabpanel")
          .getByRole("button", { name: /^Copy link to / });
        await expect(copy).toBeVisible();
        expect(
          await copy.evaluate(
            (node) => node.getBoundingClientRect().right - window.innerWidth
          )
        ).toBeLessThanOrEqual(1);
        expect(
          await page.evaluate(() => document.documentElement.scrollWidth)
        ).toBe(320);
        await copy.click();
        await expect
          .poll(() => page.evaluate(() => navigator.clipboard.readText()))
          .toBe("https://utils.live" + path + hash);
        expect(errors).toEqual([]);
      });
    }
  }
}
