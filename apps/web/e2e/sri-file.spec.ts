import { createHash } from "node:crypto";
import { expect, test } from "@playwright/test";
import { inputEditor } from "./input-editor";

test("SRI verifies the downloaded asset's original bytes and retains pasted text", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/web/sri-hash-generator");
  const editor = inputEditor(page);
  await editor.locator(".view-lines").click();
  await page.keyboard.insertText("keep this text");
  await page.getByRole("tab", { name: "Original file" }).click();
  const bytes = Buffer.concat([
    Buffer.from([0xef, 0xbb, 0xbf]),
    Buffer.from("console.log(42);\r\n"),
  ]);
  const digest =
    "sha384-" + createHash("sha384").update(bytes).digest("base64");
  const other =
    "sha384-" +
    createHash("sha384").update("console.log(42);\r\n").digest("base64");
  const upload = page.getByLabel("Choose or drop an asset file");
  await upload.setInputFiles({
    name: "fixture.js",
    mimeType: "text/javascript",
    buffer: bytes,
  });
  await expect(
    page.getByRole("status").filter({ hasText: "fixture.js" })
  ).toContainText("21 bytes");
  await expect(page.getByText(digest, { exact: true })).toBeVisible();
  await page
    .locator("dd")
    .filter({ hasText: digest })
    .getByRole("button", { name: "Copy to clipboard" })
    .click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    digest
  );
  const expected = page.getByLabel("Expected integrity value (optional)");
  await expected.fill('integrity="' + other + '"');
  await expect(
    page.getByRole("status").filter({ hasText: "does not match" })
  ).toContainText("SHA-384");
  await expected.fill(digest);
  await expect(
    page.getByText("The file matches the SHA-384 digest.")
  ).toBeVisible();
  await page.getByRole("tab", { name: "Pasted text" }).click();
  await expect(editor.locator(".view-lines")).toContainText("keep this text");
  await page.getByRole("tab", { name: "Original file" }).click();
  await expect(expected).toHaveValue(digest);
  await upload.setInputFiles({
    name: "empty.js",
    mimeType: "text/javascript",
    buffer: Buffer.alloc(0),
  });
  await expect(
    page.getByRole("status").filter({ hasText: "empty.js" })
  ).toContainText("0 bytes");
  await expect(
    page.getByText("The file does not match the SHA-384 digest.")
  ).toBeVisible();
});

test("SRI clears superseded or oversized file results", async ({ page }) => {
  await page.addInitScript(() => {
    File.prototype.arrayBuffer = async function (): Promise<ArrayBuffer> {
      if (this.name === "delayed.js") {
        document.documentElement.dataset.readingSri = "true";
        await new Promise<void>((resolve) =>
          window.addEventListener("finish-sri-read", () => resolve(), {
            once: true,
          })
        );
      }
      return Blob.prototype.arrayBuffer.call(this);
    };
  });
  await page.goto("/en/tools/web/sri-hash-generator");
  await expect(inputEditor(page)).toBeVisible();
  await page.getByRole("tab", { name: "Original file" }).click();
  const upload = page.getByLabel("Choose or drop an asset file");
  await upload.setInputFiles({
    name: "delayed.js",
    mimeType: "text/javascript",
    buffer: Buffer.from("delayed"),
  });
  await expect(page.locator("html")).toHaveAttribute(
    "data-reading-sri",
    "true"
  );
  await upload.setInputFiles({
    name: "latest.js",
    mimeType: "text/javascript",
    buffer: Buffer.from("latest"),
  });
  await expect(
    page.getByRole("status").filter({ hasText: "latest.js" })
  ).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("finish-sri-read")));
  const digest =
    "sha512-" + createHash("sha512").update("latest").digest("base64");
  await expect(page.getByText(digest, { exact: true })).toBeVisible();
  await upload.setInputFiles({
    name: "large.js",
    mimeType: "text/javascript",
    buffer: Buffer.alloc(5 * 1024 * 1024 + 1),
  });
  await expect(
    page.getByRole("status").filter({ hasText: "5,242,880 bytes or less" })
  ).toBeVisible();
  await expect(page.getByText(digest, { exact: true })).toHaveCount(0);
});
