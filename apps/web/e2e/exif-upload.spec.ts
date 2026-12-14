import { inputEditor } from "./input-editor";
import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { sampleJpeg } from "../../../packages/tools/src/tools/image/sample-images";

test("reads metadata from an uploaded JPEG and downloads the report", async ({
  page,
}) => {
  await page.goto("/en/tools/image/exif-reader");
  await expect(inputEditor(page)).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles({
    name: "sample-card.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from(
      sampleJpeg.slice(sampleJpeg.indexOf(",") + 1),
      "base64"
    ),
  });
  await expect(page.locator(".output-status-success")).toBeVisible();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const path = await (await downloaded).path();
  if (!path) throw new Error("Missing metadata report download");
  expect(await readFile(path, "utf8")).toBe(
    "JPEG dimensions: 96 × 64 px\nSoftware: utils.live sample\nGPS metadata: absent"
  );
});
