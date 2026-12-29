import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { test, expect, type Page } from "./browser-test";
import axe from "axe-core";

// Cover each shared surface on PRs. The full pass uses the same checks on
// every entry in the actual sitemap and can be narrowed with Playwright -g.
const sampleRoutes = [
  "/en",
  "/en/tools",
  "/en/blog/regex-tester-guide",
  "/en/tools/json/formatter",
  "/en/tools/csv/stats",
  "/en/tools/regex/regex-tester",
  "/en/tools/markdown/pr-template",
  "/en/tools/reference/emoji-reference",
  "/en/tools/text/diff",
  "/en/tools/image/image-resizer",
];

function routes(): string[] {
  if (process.env.CATALOG_AUDIT !== "1") return sampleRoutes;
  const sitemap = readFileSync(
    resolve(__dirname, "../out/sitemap.xml"),
    "utf8"
  );
  const paths = Array.from(
    sitemap.matchAll(/<loc>([^<]+)<\/loc>/g),
    ([, url]) => new URL(url!).pathname
  );
  if (!sampleRoutes.every((path) => paths.includes(path))) {
    throw new Error(
      "Build the complete static export before checking the catalog."
    );
  }
  return paths;
}

// These first examples intentionally demonstrate how to find a validation issue.
const validationExamples = new Set([
  "/en/tools/css/validator",
  "/en/tools/html/validator",
  "/en/tools/markdown/linter",
]);

async function loadSample(page: Page, path: string): Promise<void> {
  if (!/^\/en\/tools\/[^/]+\/[^/]+$/.test(path)) return;
  if (path === "/en/tools/math/prime-factorization") {
    await page
      .getByRole("button", { name: "360", exact: true })
      .first()
      .click();
    await expect(
      page.getByRole("button", { name: "Download", exact: true }).first()
    ).toBeVisible();
  } else {
    await page
      .getByRole("button", { name: /^(Load sample data|Try example)$/ })
      .first()
      .click();
    const status = validationExamples.has(path)
      ? ".output-status-error"
      : ".output-status-success";
    await expect(page.locator(status).first()).toBeVisible();
    await expect(page.locator(".editor-error")).toHaveCount(0);
    await expect(page.locator("#panel-output .animate-spin")).toHaveCount(0);
  }
}

const pages = routes();
const screens = [
  ["light", 1366],
  ["dark", 320],
] as const;
const extraScreens = [
  ["light", 320],
  ["dark", 1366],
  ["dark", 768],
] as const;
const layouts =
  process.env.CATALOG_EXTENDED === "1"
    ? [...screens, ...extraScreens]
    : screens;
for (const [theme, width] of layouts) {
  test.describe("Accessibility · " + theme + " · " + width, () => {
    test.use({ viewport: { width, height: 840 }, colorScheme: theme });
    for (const path of pages) {
      test(path, async ({ page, baseURL }) => {
        if (
          !baseURL ||
          !["127.0.0.1", "localhost"].includes(new URL(baseURL).hostname)
        ) {
          throw new Error("This audit runs on a local server.");
        }
        const errors: string[] = [];
        page.on("pageerror", (error) => errors.push(error.message));
        page.on("console", (message) => {
          if (/MISSING_MESSAGE|INSUFFICIENT_PATH/.test(message.text()))
            errors.push(message.text());
        });
        await page.emulateMedia({ reducedMotion: "reduce" });
        const response = await page.goto(path, {
          waitUntil: "domcontentloaded",
        });
        expect(response?.status()).toBe(200);
        await expect(
          page.locator("#startup-notice[data-ready]")
        ).toBeAttached();
        await expect(page.locator("html")).toHaveClass(
          new RegExp("\\b" + theme + "\\b")
        );
        await loadSample(page, path);
        await page.evaluate(async () => {
          await document.fonts.ready;
        });
        await page.addScriptTag({ content: axe.source });
        const result = await page.evaluate(async () => {
          const api = (window as Window & { axe?: typeof axe }).axe;
          if (!api) throw new Error("The local axe script did not load.");
          const report = await api.run(document, {
            runOnly: {
              type: "tag",
              values: [
                "wcag2a",
                "wcag2aa",
                "wcag21a",
                "wcag21aa",
                "wcag22aa",
                "best-practice",
              ],
            },
          });
          const clippedCards = Array.from(
            document.querySelectorAll<HTMLElement>(
              "main .tool-link :is(p, span).text-muted-foreground"
            )
          )
            .filter(
              (element) =>
                element.clientWidth > 0 &&
                (element.scrollWidth > element.clientWidth + 1 ||
                  element.scrollHeight > element.clientHeight + 1)
            )
            .map((element) => element.textContent?.slice(0, 90));
          return {
            clippedCards,
            overflow: document.documentElement.scrollWidth - window.innerWidth,
            violations: report.violations.map(({ id, nodes }) => ({
              id,
              targets: nodes.slice(0, 4).map(({ target, failureSummary }) => ({
                target,
                failureSummary,
              })),
            })),
          };
        });
        expect(result.overflow).toBeLessThanOrEqual(0);
        expect(result.clippedCards).toEqual([]);
        expect(result.violations).toEqual([]);
        expect(errors).toEqual([]);
      });
    }
  });
}
