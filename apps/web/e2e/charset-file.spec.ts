import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";

test("compares original bytes and exports the selected full UTF-8 text", async ({
  page,
}) => {
  await page.goto("/en/tools/encoding/charset-detector");
  await page.getByRole("tab", { name: "Original file" }).click();
  await page.getByLabel("Original text file").setInputFiles({
    name: "example.txt",
    mimeType: "text/plain",
    buffer: Buffer.concat([
      Buffer.from([0x63, 0x61, 0x66, 0xe9]),
      Buffer.alloc(1500, 0x61),
    ]),
  });
  await expect(page.getByRole("status")).toContainText("invalid UTF-8");
  await expect(
    page.getByRole("button", { name: "Download", exact: true })
  ).toHaveCount(0);
  await page.getByRole("radio", { name: /Windows-1252/ }).check();
  const nextDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const download = await nextDownload;
  expect(download.suggestedFilename()).toBe("example.txt.utf8.txt");
  const path = await download.path();
  if (!path) throw new Error("Missing UTF-8 download");
  expect(await readFile(path)).toEqual(Buffer.from("café" + "a".repeat(1500)));
  await page.getByRole("tab", { name: "Pasted text" }).click();
  await expect(
    page.getByText(/Pasted text shows character compatibility/)
  ).toBeVisible();
});
