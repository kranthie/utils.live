import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { sampleMetadataJpeg } from "../../../packages/tools/src/tools/image/sample-images";

test("downloads a metadata-cleaned progressive JPEG with the original pixels", async ({
  page,
}) => {
  await page.goto("/en/tools/image/exif-remover");
  await expect(
    page.getByRole("button", { name: /Choose image/ })
  ).toBeEnabled();
  const upload = page.locator('input[type="file"]');
  const source = Buffer.from(sampleMetadataJpeg.split(",")[1]!, "base64");
  await upload.setInputFiles({
    name: "fixture.jpg",
    mimeType: "image/jpeg",
    buffer: source,
  });
  await expect(
    page.getByRole("status").filter({ hasText: /EXIF/ })
  ).toContainText("Photoshop / IPTC");
  const save = page.getByRole("link", { name: "Download", exact: true });
  const next = page.waitForEvent("download");
  await save.click();
  const download = await next;
  expect(download.suggestedFilename()).toMatch(/\.jpe?g$/);
  const path = await download.path();
  if (!path) throw new Error("Missing JPEG download");
  const bytes = await readFile(path);
  expect(bytes.toString("latin1")).not.toMatch(
    /Exif|xmpmeta|Photoshop|private|fixture/i
  );
  expect(bytes.subarray(-2)).toEqual(Buffer.from([0xff, 0xd9]));
  // Independently decode both images in the browser and compare every pixel.
  const [original, cleaned] = await page.evaluate(
    async (urls) => {
      return Promise.all(
        urls.map(async (url) => {
          const image = new Image();
          image.src = url;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = image.naturalWidth;
          canvas.height = image.naturalHeight;
          const ctx = canvas.getContext("2d")!;
          ctx.drawImage(image, 0, 0);
          return {
            width: canvas.width,
            height: canvas.height,
            pixels: [
              ...ctx.getImageData(0, 0, canvas.width, canvas.height).data,
            ],
          };
        })
      );
    },
    [sampleMetadataJpeg, "data:image/jpeg;base64," + bytes.toString("base64")]
  );
  expect(original).toMatchObject({ width: 17, height: 9 });
  expect(cleaned).toEqual(original);

  await upload.setInputFiles({
    name: "broken.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0, 1]),
  });
  await expect(
    page.getByText(/Invalid or incomplete JPEG/).first()
  ).toBeVisible();
  await expect(save).toHaveCount(0);
});

test("keeps the download reachable on a narrow phone screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/en/tools/image/exif-remover");
  await expect(
    page.getByRole("button", { name: /Choose image/ })
  ).toBeEnabled();
  await page.locator('input[type="file"]').setInputFiles({
    name: "photo.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(sampleMetadataJpeg.split(",")[1]!, "base64"),
  });
  const preview = page.getByRole("region", { name: "Preview", exact: true });
  const save = preview.getByRole("link", { name: "Download", exact: true });
  await expect(save).toBeVisible();
  await save.evaluate((link) =>
    window.scrollBy(0, link.getBoundingClientRect().y - window.innerHeight / 2)
  );
  expect(
    await save.evaluate((link) => {
      const rect = link.getBoundingClientRect();
      const hit = document.elementFromPoint(
        rect.x + rect.width / 2,
        rect.y + rect.height / 2
      );
      return (
        rect.left >= 0 && rect.right <= window.innerWidth && link.contains(hit)
      );
    })
  ).toBe(true);
  const downloadable = page.waitForEvent("download");
  await save.click();
  expect((await downloadable).suggestedFilename()).toMatch(/\.jpe?g$/);
});
