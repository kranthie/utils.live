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
