import { inputEditor } from "./input-editor";
import { expect, test } from "./browser-test";

for (const [tool, original, alternate] of [
  ["encoding/bom-remover", "Pasted text", "Original file"],
  ["encoding/charset-detector", "Pasted text", "Original file"],
  ["regex/regex-tester", "Single input", "Test suite"],
] as const) {
  test(`${tool} preserves its editor and scopes shortcuts across mode changes`, async ({
    page,
  }) => {
    await page.goto("/en/tools/" + tool);
    const editor = inputEditor(page);
    const text = editor.locator(".view-lines");
    await text.click();
    await page.keyboard.insertText("KeepMyText123");
    await expect(text).toContainText("KeepMyText123");
    for (let round = 0; round < 2; round++) {
      await page.getByRole("tab", { name: alternate, exact: true }).click();
      await expect(editor).toBeHidden();
      // A shortcut used in this mode must leave the inactive input untouched.
      await page.keyboard.press("Alt+Shift+Backspace");
      await page.getByRole("tab", { name: original, exact: true }).click();
      await expect(text).toBeVisible();
      await expect(text).toContainText("KeepMyText123");
    }
  });
}

for (const tool of [
  "encoding/charset-detector",
  "encoding/bom-remover",
  "regex/regex-tester",
  "web/sri-hash-generator",
  "encoding/base64-encode",
  "encoding/base64-decode",
  "encoding/base64url-encode",
  "encoding/base64url-decode",
]) {
  test(`${tool} documentation and runnable examples stay reachable in its alternate mode`, async ({
    page,
  }) => {
    await page.goto("/en/tools/" + tool);
    await expect(inputEditor(page)).toBeVisible();
    const mode = page.getByRole("tablist").first().getByRole("tab").nth(1);
    await mode.click();
    await expect(mode).toHaveAttribute("aria-selected", "true");
    for (const id of ["documentation", "examples"]) {
      await page
        .locator('a[href="#' + id + '"]')
        .first()
        .click();
      await expect(page.locator("#" + id)).toBeInViewport();
      await expect(mode).toHaveAttribute("aria-selected", "true");
    }
    await page
      .getByRole("button", { name: "Load Example", exact: true })
      .first()
      .click();
    await expect(inputEditor(page)).toBeInViewport();
    await expect(mode).toHaveAttribute("aria-selected", "false");
  });
}

test("a file stays available through cancelling and then accepting an example on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 840 });
  await page.goto("/en/tools/encoding/bom-remover");
  const text = inputEditor(page).locator(".view-lines");
  await text.click();
  await page.keyboard.insertText("unfinished");
  await expect(text).toContainText("unfinished");
  const file = page.getByRole("tab", { name: "Original file", exact: true });
  await file.click();
  await page.getByLabel("Original text file").setInputFiles({
    name: "kept.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("efbbbf41", "hex"),
  });
  const save = page.getByRole("button", { name: "Download without BOM" });
  await expect(save).toBeVisible();
  const load = page
    .getByRole("button", { name: "Load Example", exact: true })
    .first();
  await load.click();
  const dialog = page.getByRole("dialog", { name: "Replace current input?" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Keep editing" }).click();
  await expect(save).toBeVisible();
  await expect(file).toHaveAttribute("aria-selected", "true");
  await page.getByRole("tab", { name: "Pasted text", exact: true }).click();
  await expect(text).toContainText("unfinished");
  await file.click();
  await load.click();
  await dialog.getByRole("button", { name: "Load Example" }).click();
  await expect(text).toContainText("Hello, World!");
  await expect(page.locator("#workspace")).toBeInViewport();
  await file.click();
  await expect(save).toBeVisible();
  await expect(page.getByText("kept.csv", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});

test("loading a single regex example keeps the draft test cases", async ({
  page,
}) => {
  await page.goto("/en/tools/regex/regex-tester");
  await expect(inputEditor(page)).toBeVisible();
  const tab = page.getByRole("tab", { name: "Test suite", exact: true });
  await tab.click();
  const suite = page.getByRole("region", { name: "Test suite" });
  const pattern = suite.getByLabel("Suite pattern");
  const item = suite
    .getByRole("group", { name: "Case 1", exact: true })
    .getByLabel("Test input");
  await pattern.fill("sample([0-9]+)");
  await item.fill("sample42");
  await page
    .getByRole("button", { name: "Load Example", exact: true })
    .first()
    .click();
  await expect(inputEditor(page)).toBeInViewport();
  await tab.click();
  await expect(pattern).toHaveValue("sample([0-9]+)");
  await expect(item).toHaveValue("sample42");
});
