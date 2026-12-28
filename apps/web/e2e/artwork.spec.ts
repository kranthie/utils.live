import { readFile } from "node:fs/promises";
import { Resvg } from "@resvg/resvg-js";
import jsQR from "jsqr";
import { test, expect, type Page } from "./browser-test";

async function save(page: Page, extension: string): Promise<Buffer> {
  const pending = page.waitForEvent("download");
  const name = extension.endsWith(".png") ? "Download PNG" : "Download";
  await page
    .locator(".result-panel")
    .getByRole("button", { name, exact: true })
    .click();
  const file = await pending;
  expect(file.suggestedFilename().endsWith(extension)).toBe(true);
  return readFile(await file.path());
}

function pixels(png: Buffer, width: number, height: number): Uint8ClampedArray {
  expect(png.toString("ascii", 1, 4)).toBe("PNG");
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([width, height]);
  const src = "data:image/png;base64," + png.toString("base64");
  const decoded = new Resvg(
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}"><image width="${width}" height="${height}" xlink:href="${src}"/></svg>`
  ).render();
  return new Uint8ClampedArray(decoded.pixels);
}

test("scan the current QR and download the same pixels at the chosen size", async ({
  page,
}) => {
  await page.goto("/en/tools/diagram/qr-code-generator");
  const text = page.locator("#gen-text");
  const scan = page.getByRole("button", { name: "Test scan" });
  await expect(scan).toHaveCount(0);
  const value = "https://example.org/docs?topic=café&view=mobile";
  await text.fill(value);
  const size = page.getByRole("combobox", { name: "PNG dimensions" });
  await size.selectOption("2");
  await scan.click();
  const status = page.getByText(/Decoded locally at this size/);
  await expect(status).toBeVisible();
  const png = await save(page, "@2x.png");
  expect(jsQR(pixels(png, 400, 400), 400, 400)?.data).toBe(value);
  await page.locator("#gen-darkColor").fill("#ffffff");
  await expect(status).toHaveCount(0);
  await expect(size).toHaveValue("2");
  await scan.click();
  await expect(page.getByText(/Could not read it/)).toBeVisible();
  await text.clear();
  await expect(scan).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Download PNG" })).toHaveCount(
    0
  );
  await page
    .getByRole("button", { name: "Load sample data", exact: true })
    .click();
  await page
    .getByRole("dialog", { name: "Replace current input?" })
    .getByRole("button", { name: "Load Example" })
    .click();
  await expect(scan).toBeVisible();
});

test("the phone scan reports readability without repeating the Wi-Fi credentials", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 668 });
  await page.goto("/en/tools/diagram/wifi-qr-code");
  const ssid = "Sample-network";
  const secret = "sample&qr";
  await page.locator("#field-ssid").fill(ssid);
  await page.locator("#field-password").fill(secret);
  const panel = page.locator(".result-panel");
  await panel.getByRole("button", { name: "Test scan" }).click();
  await expect(panel.getByText(/Decoded locally/)).toBeVisible();
  await expect(panel).not.toContainText(ssid);
  await expect(panel).not.toContainText(secret);
  const png = await save(page, ".png");
  const data = jsQR(pixels(png, 200, 200), 200, 200)?.data;
  expect(data).toContain(ssid);
  expect(data).toContain(secret);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});

test("a wave sample shows a preview and exact source and exports visible layers", async ({
  page,
}) => {
  await page.goto("/en/tools/svg/svg-wave-generator");
  const img = page.locator(".code-snippet img");
  await expect(img).toBeAttached();
  await expect
    .poll(() => img.evaluate((e) => (e as HTMLImageElement).naturalWidth))
    .toBeGreaterThan(0);
  const snippet = page
    .locator(".code-snippet")
    .filter({ has: page.locator("img") });
  await snippet.locator("summary").click();
  await page.getByRole("button", { name: "Load Example", exact: true }).click();
  const source = await save(page, ".svg");
  expect(await snippet.locator("pre").textContent()).toBe(source.toString());
  const backdrop = page.getByRole("group", { name: "Preview background" });
  await expect(
    backdrop.getByRole("button", { name: "Show transparency" })
  ).toHaveAttribute("aria-pressed", "true");
  const dark = backdrop.getByRole("button", { name: "Dark background" });
  await dark.click();
  await expect(dark).toHaveAttribute("aria-pressed", "true");
  const rgba = pixels(await save(page, ".png"), 1200, 150);
  const column = Array.from(
    { length: 150 },
    (_, y) => rgba[(y * 1200 + 1) * 4 + 3]!
  );
  for (const alpha of [0, 85, 170, 255])
    expect(column.some((n) => Math.abs(n - alpha) < 3)).toBe(true);
  await page.locator("#gen-width").fill("580");
  await expect(
    page.getByRole("combobox", { name: "PNG dimensions" })
  ).toContainText("580 × 150");
  await expect(dark).toHaveAttribute("aria-pressed", "true");
  pixels(await save(page, ".png"), 580, 150);
});

test("a placeholder URL list exports as text and can switch back to graphics", async ({
  page,
}) => {
  await page.goto("/en/tools/image/placeholder-image");
  const png = page.getByRole("button", { name: "Download PNG" });
  await expect(png).toBeVisible();
  await page.locator("#gen-format").click();
  await page.getByRole("option", { name: /^url$/i }).click();
  await expect(png).toHaveCount(0);
  expect((await save(page, ".txt")).toString()).toContain(
    "https://placehold.co/300x200"
  );
  await page.locator("#gen-format").click();
  await page.getByRole("option", { name: /^svg$/i }).click();
  await expect(png).toBeVisible();
  expect((await save(page, ".svg")).toString()).toMatch(/^<svg/);
});

test("a favicon with literal punctuation renders and downloads as valid SVG", async ({
  page,
}) => {
  await page.goto("/en/tools/html/favicon-generator");
  await page.locator("#gen-text").fill("R&");
  await page
    .getByRole("button", { name: /^Generate/ })
    .first()
    .click();
  const svg = await save(page, ".svg");
  expect(svg.toString()).toContain("R&amp;");
  expect(new Resvg(svg).render().width).toBe(64);
  pixels(await save(page, ".png"), 64, 64);
});
