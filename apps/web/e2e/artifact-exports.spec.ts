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

test("OpenAPI JSON and YAML downloads preserve the API contract through a round trip", async ({
  page,
}) => {
  const yamlPath = "/en/tools/api/openapi-to-json";
  const yamlSource = `openapi: 3.1.0
info:
  title: Inventory
  version: "001"
  description: |
    Inventory service.
    Returns stock levels.
servers:
  - url: https://example.test
x-controls: {"row\\tlabel": "before\\u0085after"}
paths:
  /items:
    get:
      responses:
        '200': &success {description: OK, x-id: 9007199254740993}
        default: *success
`;
  const upload = async (file: {
    name: string;
    mimeType: string;
    buffer: Buffer;
  }): Promise<void> => {
    await expect(inputEditor(page)).toBeVisible();
    await page.locator('input[type="file"]').setInputFiles(file);
    await expect(page.locator(".output-status-success")).toBeVisible();
  };

  await page.goto(yamlPath);
  await upload({
    name: "inventory.yaml",
    mimeType: "application/yaml",
    buffer: Buffer.from(yamlSource),
  });
  const jsonFile = await readDownload(page, "json", "application/json");
  const json = jsonFile.buffer.toString("utf8");
  expect(JSON.parse(json) as unknown).toMatchObject({
    info: {
      title: "Inventory",
      version: "001",
      description: "Inventory service.\nReturns stock levels.\n",
    },
    servers: [{ url: "https://example.test" }],
    "x-controls": { "row\tlabel": "before\u0085after" },
    paths: {
      "/items": { get: { responses: { default: { description: "OK" } } } },
    },
  });
  expect(json.match(/9007199254740993/g)).toHaveLength(2);

  await page.goto("/en/tools/api/json-to-openapi");
  await upload({ ...jsonFile, mimeType: "application/json" });
  const yamlFile = await readDownload(page, "yaml", "application/yaml");
  const yamlText = yamlFile.buffer.toString("utf8");
  expect(yamlText).toContain("openapi: 3.1.0");
  expect(yamlText).toContain('"row\\tlabel": "before\\u0085after"');
  await page.goto(yamlPath);
  await upload({ ...yamlFile, mimeType: "application/yaml" });
  const roundTrip = await readDownload(page, "json", "application/json");
  expect(roundTrip.buffer.toString("utf8")).toBe(json);

  await page.locator('input[type="file"]').setInputFiles({
    name: "invalid.yaml",
    mimeType: "application/yaml",
    buffer: Buffer.from("paths: ["),
  });
  await expect(page.getByText(/at line 1, column/i).first()).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Download", exact: true })
  ).toHaveCount(0);
});
