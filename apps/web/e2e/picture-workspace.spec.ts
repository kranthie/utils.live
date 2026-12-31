import { enableTextClipboard } from "./clipboard";
import { unzipSync } from "fflate";
import { readFile } from "node:fs/promises";
import { expect, test, type Page, type Locator } from "./browser-test";
import {
  samplePng,
  samplePngBase64,
} from "../../../packages/tools/src/tools/image/sample-images";
import { inputEditor } from "./input-editor";

async function fixture(page: Page, transparent = false): Promise<Buffer> {
  const body = await page.evaluate((alpha) => {
    const canvas = document.createElement("canvas");
    canvas.width = 5;
    canvas.height = 3;
    const ctx = canvas.getContext("2d")!;
    const pixels = ctx.createImageData(5, 3);
    for (let n = 0; n < 15; n++)
      pixels.data.set([n * 10, n % 3, n, alpha && n === 0 ? 0 : 255], n * 4);
    ctx.putImageData(pixels, 0, 0);
    return canvas.toDataURL().split(",")[1]!;
  }, transparent);
  return Buffer.from(body, "base64");
}

async function png(
  page: Page,
  link: Locator,
  expectedBytes?: Uint8Array
): Promise<{ width: number; height: number; pixels: number[] }> {
  const promise = page.waitForEvent("download");
  await link.click();
  const file = await promise;
  expect(file.suggestedFilename()).toMatch(/\.png$/);
  const binary = await readFile(await file.path());
  if (expectedBytes) expect(binary.equals(expectedBytes)).toBe(true);
  expect(binary.toString("ascii", 1, 4)).toBe("PNG");
  return page.evaluate(
    async (src) => {
      const image = new Image();
      image.src = src;
      await image.decode();
      const canvas = document.createElement("canvas");
      const width = (canvas.width = image.naturalWidth);
      const height = (canvas.height = image.naturalHeight);
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(image, 0, 0);
      return {
        width,
        height,
        pixels: Array.from(ctx.getImageData(0, 0, width, height).data),
      };
    },
    "data:image/png;base64," + binary.toString("base64")
  );
}

test("a split on an uneven grid preserves every pixel in the downloaded PNG tiles", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/en/tools/image/image-splitter");
  await expect(
    page.getByRole("button", { name: /Choose image/ })
  ).toBeEnabled();
  await page.locator('input[type="file"]').setInputFiles({
    name: "grid.png",
    mimeType: "image/png",
    buffer: await fixture(page),
  });
  const grid = page.locator(".picture-tiles");
  await expect(grid.getByRole("link")).toHaveCount(4);
  const saving = page.waitForEvent("download");
  await grid.getByRole("button", { name: "Download ZIP" }).click();
  const archive = await saving;
  expect(archive.suggestedFilename()).toBe("tiles.zip");
  const zip = unzipSync(await readFile(await archive.path()));
  expect(Object.keys(zip)).toEqual([
    "tile-1-1.png",
    "tile-1-2.png",
    "tile-2-1.png",
    "tile-2-2.png",
  ]);
  const restored: number[] = [];
  for (let r = 0; r < 2; r++)
    for (let c = 0; c < 2; c++) {
      const tile = await png(
        page,
        grid.getByRole("link", {
          name: "Download Tile " + (r + 1) + ", " + (c + 1),
        }),
        zip["tile-" + (r + 1) + "-" + (c + 1) + ".png"]
      );
      expect([tile.width, tile.height]).toEqual([2 + c, 1 + r]);
      for (let y = 0; y < tile.height; y++)
        for (let x = 0; x < tile.width; x++) {
          const n = (y + r) * 5 + x + 2 * c;
          const index = (y * tile.width + x) * 4;
          expect(tile.pixels.slice(index, index + 4)).toEqual([
            n * 10,
            n % 3,
            n,
            255,
          ]);
          restored.push(n);
        }
    }
  expect(restored.sort((a, b) => a - b)).toEqual(
    Array.from({ length: 15 }, (_, i) => i)
  );
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBe(320);
});

test("image diff accepts two files and exports only changed pixels in red, including alpha changes", async ({
  page,
}) => {
  await page.goto("/en/tools/image/image-diff");
  const files = page.locator('input[type="file"]');
  await expect(files).toHaveCount(2);
  await expect(files.first()).toBeEnabled();
  await Promise.all(
    [false, true].map(async (alpha, i) => {
      const buffer = await fixture(page, alpha);
      await files.nth(i).setInputFiles({
        name: "test" + i + ".png",
        mimeType: "image/png",
        buffer,
      });
    })
  );
  const result = page.locator(".picture-result");
  await expect(result).toContainText("1 of 15 pixels differ");
  await expect(result).toContainText("93.33% similar");
  await result.getByRole("button", { name: "Compare" }).click();
  await result.getByRole("slider", { name: "Compare" }).press("ArrowRight");
  await expect(result.getByRole("slider", { name: "Compare" })).toHaveValue(
    "51"
  );
  await result.getByRole("button", { name: "Zoom in" }).click();
  const decoded = await png(
    page,
    result.getByRole("link", { name: "Download" })
  );
  expect([decoded.width, decoded.height]).toEqual([5, 3]);
  expect(decoded.pixels.slice(0, 4)).toEqual([255, 0, 0, 255]);
  expect(decoded.pixels.filter((_, i) => i % 4 === 3).slice(1)).toEqual(
    Array(14).fill(128)
  );
  await page
    .getByRole("button", { name: "Clear input · Second image" })
    .click();
  await expect(
    page.getByRole("link", { name: "Download", exact: true })
  ).toHaveCount(0);
});

test("color picking maps displayed pixels to source coordinates with both pointer and keyboard", async ({
  page,
  context,
}) => {
  await enableTextClipboard(context);
  await page.setViewportSize({ width: 385, height: 840 });
  await page.goto("/en/tools/image/color-picker-from-image");
  await page.getByRole("button", { name: "Load sample data" }).click();
  const control = page.locator(".pixel-picker");
  await expect(control).toBeVisible();
  await expect
    .poll(() => control.evaluate((e) => e.clientWidth))
    .toBeGreaterThan(192);
  const box = await control.boundingBox();
  await control.click({
    position: { x: (box!.width * 72.5) / 96, y: (box!.height * 32.5) / 64 },
  });
  const result = page.locator(".color-preview");
  await expect(result).toContainText("(72, 32)");
  await control.press("ArrowRight");
  await expect(result).toContainText("(73, 32)");
  await result.getByRole("button", { name: /^Copy HEX / }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toMatch(/^#[\da-f]{6}$/i);
  await page.getByRole("button", { name: "Text", exact: true }).click();
  await expect(inputEditor(page).locator(".view-lines")).toContainText(
    "data:image/png"
  );
});

test("an image file can be copied as a data URL and a base64 text file decodes to actual pixels", async ({
  page,
  context,
}) => {
  await enableTextClipboard(context);
  await page.goto("/en/tools/image/image-to-data-url");
  await expect(
    page.getByRole("button", { name: /Choose image/ })
  ).toBeEnabled();
  await page.locator('input[type="file"]').setInputFiles({
    name: "sample.png",
    mimeType: "image/png",
    buffer: Buffer.from(samplePngBase64, "base64"),
  });
  await page.locator(".editor-copy-output").click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(samplePng);
  await page.goto("/en/tools/image/base64-to-image");
  await expect(inputEditor(page)).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles({
    name: "fixture.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(samplePngBase64),
  });
  const decoded = await png(
    page,
    page.getByRole("link", { name: "Download", exact: true })
  );
  expect([decoded.width, decoded.height]).toEqual([96, 64]);
});

test("histogram bins and color palette are visual with the plain report still available", async ({
  page,
}) => {
  await page.goto("/en/tools/image/image-histogram");
  await page.getByRole("button", { name: "Load sample data" }).click();
  await expect(
    page.locator(".result-panel .picture-chart [role=img]")
  ).toHaveCount(16);
  await page.getByRole("button", { name: "Report", exact: true }).click();
  await expect(page.locator(".result-panel .view-lines")).toContainText(
    "Distribution"
  );
  await page.goto("/en/tools/image/dominant-colors");
  await page.getByRole("button", { name: "Load sample data" }).click();
  await expect(
    page.getByRole("button", { name: "Copy CSS variables" })
  ).toBeVisible();
});

test("the crop selects original pixels, with exact keyboard movement and resizing", async ({
  page,
}) => {
  await page.goto("/en/tools/image/image-cropper");
  await page.getByRole("button", { name: "Load sample data" }).click();
  const crop = page.locator(".crop-surface");
  await expect(crop).toBeVisible();
  const link = page.getByRole("link", { name: "Download", exact: true });
  const original = await png(page, link);
  expect([original.width, original.height]).toEqual([24, 32]);
  await expect
    .poll(() => crop.evaluate((e) => e.clientWidth))
    .toBeGreaterThan(192);
  const rect = await crop.boundingBox();
  const at = async (x: number, y: number): Promise<void> =>
    page.mouse.move(
      rect!.x + (rect!.width * (x + 0.5)) / 96,
      rect!.y + (rect!.height * (y + 0.5)) / 64
    );
  await at(19, 19);
  await page.mouse.down();
  await at(10, 10);
  await page.mouse.up();
  await expect(crop).toHaveAccessibleName(/X 10, Y 10, 10 × 10 px/);
  await crop.press("ArrowRight");
  await crop.press("Shift+ArrowDown");
  await expect(crop).toHaveAccessibleName(/X 11, Y 10, 10 × 11 px/);
  const changed = await png(page, link);
  expect([changed.width, changed.height]).toEqual([10, 11]);
  await page.getByRole("button", { name: "Full image", exact: true }).click();
  const full = await png(page, link);
  expect([full.width, full.height]).toEqual([96, 64]);
  for (let y = 0; y < 11; y++)
    for (let x = 0; x < 10; x++) {
      const off = (y * 10 + x) * 4;
      const source = ((y + 10) * 96 + x + 11) * 4;
      expect(changed.pixels.slice(off, off + 4)).toEqual(
        full.pixels.slice(source, source + 4)
      );
    }
});

test("resize shortcuts always scale the source and square export crops the center", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/en/tools/image/image-resizer");
  await page
    .getByRole("button", { name: /Choose image/ })
    .first()
    .waitFor();
  const body = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 96;
    canvas.height = 64;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#ff0000";
    ctx.fillRect(0, 0, 96, 64);
    ctx.fillStyle = "#00ff00";
    ctx.fillRect(16, 0, 64, 64);
    return canvas.toDataURL().split(",")[1]!;
  });
  await page.locator("input[type=file]").setInputFiles({
    name: "stripes.png",
    mimeType: "image/png",
    buffer: Buffer.from(body, "base64"),
  });
  const scale = page.getByRole("group", { name: "Resize from original" });
  const download = page.getByRole("link", { name: "Download", exact: true });
  for (const [label, width, height] of [
    ["25%", 24, 16],
    ["50%", 48, 32],
    ["100%", 96, 64],
  ] as const) {
    await scale.getByRole("button", { name: label, exact: true }).click();
    await expect(page.locator(".picture-actions")).toContainText(
      width + " × " + height + " px"
    );
    const resized = await png(page, download);
    expect([resized.width, resized.height]).toEqual([width, height]);
  }
  await scale
    .getByRole("button", { name: "Center crop to 256 × 256 pixels" })
    .click();
  await expect(page.locator(".picture-actions")).toContainText("256 × 256 px");
  const square = await png(page, download);
  expect([square.width, square.height]).toEqual([256, 256]);
  for (const x of [8, 128, 247]) {
    const index = (square.width * 128 + x) * 4;
    expect(square.pixels.slice(index, index + 4)).toEqual([0, 255, 0, 255]);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});

test("a downloaded JPEG composites transparent pixels on the selected background", async ({
  page,
}) => {
  await page.goto("/en/tools/image/png-to-jpg");
  await expect(
    page.getByRole("button", { name: /Choose image/ })
  ).toBeEnabled();
  const color = page.locator("#option-backgroundColor");
  if (!(await color.isVisible()))
    await page.getByRole("button", { name: /Tool Options|^Options/i }).click();
  await color.fill("#abc");
  await color.press("Tab");
  await page.keyboard.press("Escape");
  const body = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 32;
    return canvas.toDataURL().split(",")[1]!;
  });
  await page.locator('input[type="file"]').setInputFiles({
    name: "empty.png",
    mimeType: "image/png",
    buffer: Buffer.from(body, "base64"),
  });
  const pending = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download", exact: true }).click();
  const file = await pending;
  expect(file.suggestedFilename()).toMatch(/\.jpeg$/);
  const bytes = await readFile(await file.path());
  expect([...bytes.subarray(0, 3)]).toEqual([255, 216, 255]);
  const pixel = await page.evaluate(
    async (src) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const context = document.createElement("canvas").getContext("2d")!;
      context.drawImage(img, 0, 0);
      return Array.from(context.getImageData(16, 16, 1, 1).data);
    },
    "data:image/jpeg;base64," + bytes.toString("base64")
  );
  for (const [i, value] of [170, 187, 204, 255].entries())
    expect(Math.abs(pixel[i]! - value)).toBeLessThanOrEqual(3);
});
