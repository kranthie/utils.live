import { readFile } from "node:fs/promises";
import { expect, test, type Page, type Locator } from "./browser-test";
import { enableTextClipboard } from "./clipboard";
import { samplePng } from "../../../packages/tools/src/tools/image/sample-images";

async function openExample(
  page: Page,
  slug: string
): Promise<{ tab: Locator; source: Locator; result: Locator }> {
  await page.goto("/en/tools/" + slug);
  const tab = page.locator("main [role=tabpanel]").filter({
    has: page.getByRole("button", { name: "Load Example", exact: true }),
  });
  await tab.scrollIntoViewIfNeeded();
  const snippets = tab.locator(".code-snippet");
  const result = snippets.nth(1);
  await expect(result.locator("figure img").first()).toBeVisible();
  return { tab, source: snippets.first(), result };
}

async function pixel(
  page: Page,
  src: string,
  x: number,
  y: number
): Promise<number[]> {
  return page.evaluate(
    async ({ src, x, y }) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      return [...ctx.getImageData(x, y, 1, 1).data];
    },
    { src, x, y }
  );
}

for (const [slug, x, y, expected] of [
  ["grayscale", 24, 32, [179, 179, 179, 255]],
  ["brightness-adjuster", 24, 32, [255, 255, 131, 255]],
  ["contrast-adjuster", 24, 32, [255, 197, 67, 255]],
  ["invert-colors", 24, 32, [30, 81, 168, 255]],
  ["sepia", 24, 32, [239, 213, 166, 255]],
  ["blur-filter", 0, 0, [34, 70, 99, 75]],
] as const) {
  test(
    slug +
      " shows the actual filtered pixels in the example and the downloaded PNG",
    async ({ page }) => {
      await page.setViewportSize({ width: 320, height: 740 });
      const { tab, source, result } = await openExample(page, "image/" + slug);
      await expect(source.locator("img")).toHaveAttribute("src", samplePng);
      await expect(source.locator("pre")).toBeHidden();
      await expect(result).toContainText("96 × 64 px");
      const example = await result.locator("img").getAttribute("src");
      expect(example).toMatch(/^data:image\/png;base64,/);
      await expect(result.locator("code")).toHaveText(example!);
      await expect(page.locator(".picture-result")).toHaveCount(0);
      await tab.getByRole("button", { name: "Load Example" }).click();
      const download = page.waitForEvent("download");
      await page.getByRole("link", { name: "Download", exact: true }).click();
      const file = await download;
      const image =
        "data:image/png;base64," +
        (await readFile(await file.path())).toString("base64");
      const sample = await pixel(page, example!, x, y);
      expect(await pixel(page, image, x, y)).toEqual(sample);
      for (const [i, value] of sample.entries())
        expect(Math.abs(expected[i]! - value)).toBeLessThanOrEqual(3);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth)
      ).toBe(320);
    }
  );
}

test("the example source and result copy the bytes even while a different crop is open", async ({
  page,
  context,
}) => {
  await enableTextClipboard(context);
  await page.goto("/en/tools/image/image-cropper");
  await page.getByRole("button", { name: "Load sample data" }).click();
  const output = page.getByRole("link", { name: "Download", exact: true });
  await expect(output).toBeVisible();
  await page.getByRole("button", { name: "Full image", exact: true }).click();
  await expect(page.locator(".picture-result")).toContainText("96 × 64 px");
  const current = await output.getAttribute("href");
  const tab = page.locator("main [role=tabpanel]").filter({
    has: page.getByRole("button", { name: "Load Example", exact: true }),
  });
  await tab.scrollIntoViewIfNeeded();
  for (const [i, dimensions] of ["96 × 64 px", "24 × 32 px"].entries()) {
    const snippet = tab.locator(".code-snippet").nth(i);
    await expect(snippet).toContainText(dimensions);
    const url = await snippet.locator("img").getAttribute("src");
    await snippet.locator("summary").click();
    await expect(snippet.locator("pre")).toBeVisible();
    await expect(snippet.locator("pre")).toHaveText(url!);
    await snippet.getByRole("button", { name: /copy/i }).click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toBe(url);
  }
  await expect(output).toHaveAttribute("href", current!);
});

test("comparison inputs, individual split tiles and vector conversions have real previews", async ({
  page,
}) => {
  const diff = await openExample(page, "image/image-diff");
  await expect(diff.source.locator("figure")).toHaveCount(2);
  const src = await diff.result.locator("img").getAttribute("src");
  expect(await pixel(page, src!, 24, 32)).toEqual([255, 0, 0, 255]);
  const tiles = await openExample(page, "image/image-splitter");
  await expect(tiles.result.locator("figcaption")).toHaveText(
    Array(4).fill("PNG 48 × 32 px") as string[]
  );
  const vector = await openExample(page, "svg/svg-to-png");
  await expect(vector.result).toContainText("100 × 100 px");
  await expect(vector.source.locator("img")).toHaveAttribute(
    "src",
    /^data:image\/svg\+xml/
  );
});

test("a half turn rotates full pixels without adding a transparent row", async ({
  page,
}) => {
  await page.goto("/en/tools/image/image-rotator");
  await page.getByRole("button", { name: "Load sample data" }).click();
  const download = page.getByRole("link", { name: "Download", exact: true });
  const image = page.locator(".picture-result");
  await expect(image).toContainText("64 × 96 px");
  await page.getByRole("spinbutton", { name: "Angle" }).fill("180");
  await expect(image).toContainText("96 × 64 px");
  const url = await download.getAttribute("href");
  expect(await pixel(page, url!, 0, 0)).toEqual(
    await pixel(page, samplePng, 95, 63)
  );
  expect(await pixel(page, url!, 95, 63)).toEqual(
    await pixel(page, samplePng, 0, 0)
  );
});

test.describe("static histogram example", () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 320, height: 800 } });
  test("the worked chart and report are readable without the live viewer", async ({
    page,
  }) => {
    await page.goto("/en/tools/image/image-histogram");
    const example = page.locator("main .code-snippet").nth(1);
    const bins = example.locator(".picture-chart [role=img]");
    await expect(bins).toHaveCount(16);
    await expect(bins.first()).toBeVisible();
    await expect(bins.last()).toHaveAccessibleName(/^240–255/);
    await example.locator("summary").click();
    await expect(example.locator("pre code")).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBe(320);
  });
});

test.describe("image reports", () => {
  test.use({ locale: "en-US" });
  for (const pair of [
    ["image-info", "exif-reader"],
    ["color-picker-from-image", "dominant-colors"],
    ["image-histogram", "aspect-ratio-calculator"],
  ] as const) {
    test(
      pair.join(" and ") +
        " provide complete examples matching the saved reports",
      async ({ page }) => {
        for (const slug of pair) {
          await page.goto("/en/tools/image/" + slug);
          await page.getByRole("button", { name: "Load sample data" }).click();
          const pending = page.waitForEvent("download");
          await page
            .locator(".result-panel")
            .getByRole("button", { name: "Download", exact: true })
            .click();
          const file = await pending;
          const text = await readFile(await file.path(), "utf8");
          const snippet = page.locator("main .code-snippet").nth(1);
          if (slug === "image-histogram") {
            const chart = ".picture-chart [role=img]";
            await snippet.scrollIntoViewIfNeeded();
            await expect(snippet.locator(chart)).toHaveCount(16);
            const visibleColors = await snippet
              .locator(".picture-chart span")
              .evaluateAll((bars) =>
                bars
                  .filter((bar) => bar.getBoundingClientRect().height > 0)
                  .map((bar) => getComputedStyle(bar).backgroundColor)
              );
            expect(new Set(visibleColors).size).toBe(3);
            expect(visibleColors).not.toContain("rgba(0, 0, 0, 0)");
            const liveChart = page.locator(".result-panel " + chart);
            await expect(liveChart).toHaveCount(16);
            const labels = await liveChart.evaluateAll((els) =>
              els.map((e) => e.getAttribute("aria-label"))
            );
            expect(
              await snippet
                .locator(chart)
                .evaluateAll((els) =>
                  els.map((e) => e.getAttribute("aria-label"))
                )
            ).toEqual(labels);
            await snippet.locator("summary").click();
          }
          expect(await snippet.locator("pre code").textContent(), slug).toBe(
            text
          );
        }
      }
    );
  }
});
