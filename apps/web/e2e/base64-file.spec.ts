import { expect, test } from "./browser-test";
import { readFile } from "node:fs/promises";
import { inputEditor } from "./input-editor";

test("a Base64 file round trip preserves bytes, filename and editor state", async ({
  page,
}) => {
  const bytes = Buffer.from([0, 255, 251, 128, 10, 13, 0]);
  await page.goto("/en/tools/encoding/base64-encode");
  const editor = inputEditor(page);
  await editor.locator(".view-lines").click();
  await page.keyboard.insertText("keep this text");
  await page.getByRole("tab", { name: "Encode a file" }).click();
  await page.getByLabel("Choose or drop the original file").setInputFiles({
    name: "fixture.bin",
    mimeType: "application/octet-stream",
    buffer: bytes,
  });
  await expect(
    page.getByText(bytes.toString("base64"), { exact: true })
  ).toBeVisible();
  await page.getByRole("tab", { name: "Text", exact: true }).click();
  await expect(editor.locator(".view-lines")).toContainText("keep this text");
  await page.getByRole("tab", { name: "Encode a file" }).click();
  const exported = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const encoded = await exported;
  expect(encoded.suggestedFilename()).toBe("fixture.bin.b64");
  const path = await encoded.path();
  if (!path) throw new Error("Missing Base64 output");
  const contents = await readFile(path);
  expect(contents.toString()).toBe(bytes.toString("base64"));
  await page.goto("/en/tools/encoding/base64-decode");
  await expect(inputEditor(page)).toBeVisible();
  await page.getByRole("tab", { name: "Decode to a file" }).click();
  await page.getByLabel("Choose or drop a Base64 file").setInputFiles({
    name: encoded.suggestedFilename(),
    mimeType: "text/plain",
    buffer: contents,
  });
  await expect(page.getByLabel("Output filename")).toHaveValue("fixture.bin");
  const saved = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const decoded = await saved;
  expect(decoded.suggestedFilename()).toBe("fixture.bin");
  const decodedPath = await decoded.path();
  if (!decodedPath) throw new Error("Missing binary output");
  expect(await readFile(decodedPath)).toEqual(bytes);
  await page.getByLabel("Base64 text").fill("AA=A");
  await expect(
    page
      .getByRole("tabpanel", { name: /^(Encode a file|Decode to a file)$/ })
      .getByRole("status")
  ).toContainText("Invalid Base64");
  await expect(page.getByRole("button", { name: /Download/ })).toHaveCount(0);
});

test("Base64URL file mode defaults to URL-safe and allows an empty file", async ({
  page,
}) => {
  await page.goto("/en/tools/encoding/base64url-encode");
  await expect(inputEditor(page)).toBeVisible();
  await page.getByRole("tab", { name: "Encode a file" }).click();
  await expect(page.getByRole("checkbox", { name: /URL-safe/ })).toBeChecked();
  const file = page.getByLabel("Choose or drop the original file");
  await file.setInputFiles({
    name: "byte.bin",
    mimeType: "application/octet-stream",
    buffer: Buffer.from([255]),
  });
  await expect(page.getByText("_w", { exact: true })).toBeVisible();
  await file.setInputFiles({
    name: "empty.bin",
    mimeType: "application/octet-stream",
    buffer: Buffer.alloc(0),
  });
  await expect(
    page
      .getByRole("tabpanel", { name: /^(Encode a file|Decode to a file)$/ })
      .getByRole("status")
  ).toContainText("0 bytes");
  await expect(
    page.getByRole("button", { name: "Download", exact: true })
  ).toBeVisible();
  await page.goto("/en/tools/encoding/base64url-decode");
  await expect(inputEditor(page)).toBeVisible();
  await page.getByRole("tab", { name: "Decode to a file" }).click();
  await page.getByLabel("Base64 text").fill("_w");
  await expect(
    page
      .getByRole("tabpanel", { name: /^(Encode a file|Decode to a file)$/ })
      .getByRole("status")
  ).toContainText("1 byte");
  await page.getByRole("checkbox", { name: /URL-safe/ }).uncheck();
  await expect(
    page
      .getByRole("tabpanel", { name: /^(Encode a file|Decode to a file)$/ })
      .getByRole("status")
  ).toContainText("Invalid Base64");
});

test("a pending Base64 file read cannot replace pasted text or restore a stale download", async ({
  page,
}) => {
  await page.addInitScript(() => {
    File.prototype.text = async function (): Promise<string> {
      if (this.name === "slow.b64") {
        document.documentElement.dataset.readingBase64 = "true";
        await new Promise<void>((resolve) =>
          window.addEventListener("finish-base64-read", () => resolve(), {
            once: true,
          })
        );
      }
      return Blob.prototype.text.call(this);
    };
  });
  await page.goto("/en/tools/encoding/base64-decode");
  await expect(inputEditor(page)).toBeVisible();
  await page.getByRole("tab", { name: "Decode to a file" }).click();
  await page.getByLabel("Choose or drop a Base64 file").setInputFiles({
    name: "slow.b64",
    mimeType: "text/plain",
    buffer: Buffer.from("AQ=="),
  });
  await expect(page.locator("html")).toHaveAttribute(
    "data-reading-base64",
    "true"
  );
  const source = page.getByLabel("Base64 text");
  await source.fill("/w==");
  await page.evaluate(() =>
    window.dispatchEvent(new Event("finish-base64-read"))
  );
  await expect(source).toHaveValue("/w==");
  await expect(page.getByText("ff", { exact: true })).toBeVisible();
  await page.goto("/en/tools/encoding/base64-encode");
  await expect(inputEditor(page)).toBeVisible();
  await page.getByRole("tab", { name: "Encode a file" }).click();
  const file = page.getByLabel("Choose or drop the original file");
  await file.setInputFiles({
    name: "ok.bin",
    mimeType: "application/octet-stream",
    buffer: Buffer.from([1]),
  });
  const download = page.getByRole("button", { name: "Download", exact: true });
  await expect(download).toBeVisible();
  await file.setInputFiles({
    name: "large.bin",
    mimeType: "application/octet-stream",
    buffer: Buffer.alloc(5 * 1024 * 1024 + 1),
  });
  await expect(
    page
      .getByRole("tabpanel", { name: /^(Encode a file|Decode to a file)$/ })
      .getByRole("status")
  ).toContainText("5,242,880 bytes or less");
  await expect(download).toHaveCount(0);
});
