import { inputEditor } from "./input-editor";
import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { Resvg } from "@resvg/resvg-js";
import jsQR from "jsqr";
import { prepareZXingModule, readBarcodes } from "zxing-wasm/reader";

async function readDownload(
  page: Page,
  extension: string,
  mimeType: string
): Promise<{ name: string; buffer: Buffer }> {
  // Capture the original Blob type, including charset parameters. Browsers
  // may drop those parameters when a blob URL is fetched again.
  const types = await page.evaluateHandle(() => {
    const typesByUrl = new Map<string, string>();
    const createObjectURL = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (object) => {
      const url = createObjectURL(object);
      if (object instanceof Blob) typesByUrl.set(url, object.type);
      return url;
    };
    return typesByUrl;
  });
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const file = await downloaded;
  expect(file.suggestedFilename().split(".").pop()).toBe(extension);
  expect(await types.evaluate((map, url) => map.get(url), file.url())).toBe(
    mimeType
  );
  await types.dispose();
  const path = await file.path();
  if (!path) throw new Error("Missing output download");
  return { name: file.suggestedFilename(), buffer: await readFile(path) };
}

test("the exported QR code with a logo scans back to the example URL", async ({
  page,
}) => {
  await page.goto("/en/tools/diagram/qr-with-logo");
  await page.getByRole("button", { name: "Load Example", exact: true }).click();
  const { buffer } = await readDownload(page, "svg", "image/svg+xml");
  const image = new Resvg(buffer).render();
  const payload = jsQR(
    new Uint8ClampedArray(image.pixels),
    image.width,
    image.height
  );
  expect(payload?.data).toBe("https://example.com");
});

for (const { tool, extension, mimeType, fields } of [
  {
    tool: "ical",
    extension: "ics",
    mimeType: "text/calendar;charset=utf-8",
    fields: [
      "Found 1 event(s)",
      "Title: Sprint Planning",
      "Start: 2025-03-15T10:00:00Z",
      "End: 2025-03-15T11:00:00Z",
    ],
  },
  {
    tool: "vcard",
    extension: "vcf",
    mimeType: "text/vcard;charset=utf-8",
    fields: [
      "Found 1 contact(s)",
      "Name: Jane Smith",
      "Email: jane.smith@example.com",
      "Organization: Acme Corp",
    ],
  },
]) {
  test(`the downloaded .${extension} opens in its parser`, async ({ page }) => {
    await page.goto(`/en/tools/datetime/${tool}-generator`);
    await page
      .getByRole("button", { name: "Load Example", exact: true })
      .click();
    const file = await readDownload(page, extension, mimeType);

    await page.goto(`/en/tools/datetime/${tool}-parser`);
    await expect(inputEditor(page)).toBeVisible();
    await page
      .locator('input[type="file"]')
      .setInputFiles({ ...file, mimeType });
    const parsed = await readDownload(page, "txt", "text/plain");
    expect(parsed.buffer.toString("utf8").split("\n")).toEqual(
      expect.arrayContaining(fields)
    );
  });
}

test("UPC-E exports a barcode that scans and rejects an edited check digit", async ({
  page,
}) => {
  await page.goto("/en/tools/diagram/upc-e-generator");
  await page.getByRole("button", { name: "Load Example", exact: true }).click();
  await expect(page.getByText("042100005264", { exact: true })).toBeVisible();
  const file = await readDownload(page, "svg", "image/svg+xml");
  const image = new Resvg(file.buffer, {
    fitTo: { mode: "zoom", value: 3 },
  }).render();
  const wasm = await readFile(
    require.resolve("zxing-wasm/reader/zxing_reader.wasm")
  );
  prepareZXingModule({
    overrides: { wasmBinary: Uint8Array.from(wasm).buffer },
  });
  const scanned = await readBarcodes(image.asPng(), { formats: ["UPC-E"] });
  // The reader normalizes the scanned UPC-E to its full GTIN-13.
  expect(scanned).toHaveLength(1);
  expect(scanned[0]?.text).toBe("0042100005264");
  await expect(page.getByText("04252614", { exact: true })).toBeVisible();
  await page.getByRole("textbox", { name: /Digits/i }).fill("04252615");
  await expect(
    page.getByRole("button", { name: "Download", exact: true })
  ).toHaveCount(0);
  await page.getByRole("button", { name: /^Generate.*Enter$/ }).click();
  await expect(
    page.getByText(/Invalid check digit.*Expected 4/i).first()
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Download", exact: true })
  ).toHaveCount(0);
});
