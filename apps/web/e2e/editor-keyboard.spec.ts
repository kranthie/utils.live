import { expect, test } from "@playwright/test";
import { inputEditor } from "./input-editor";

test("keyboard users can leave and reenter the editor without changing their input", async ({
  page,
}) => {
  await page.goto("/en/tools/json/formatter");
  const editor = inputEditor(page);
  await editor.locator(".view-lines").click();
  await page.keyboard.insertText('{"value":1}');
  const hint = page.getByText(
    /switch Tab between indentation and moving focus/
  );
  await expect(hint).toBeVisible();
  const shortcut = (await hint.textContent())?.includes("Control+Shift+M")
    ? "Control+Shift+m"
    : "Control+m";
  const focused = (): Promise<boolean> =>
    editor.evaluate((el) => el.contains(document.activeElement));
  await page.keyboard.press(shortcut);
  await page.keyboard.press("Tab");
  await expect.poll(focused).toBe(false);
  await expect(hint).toBeHidden();
  await page.keyboard.press("Shift+Tab");
  await expect.poll(focused).toBe(true);
  await expect(editor.locator(".view-lines")).toHaveText('{"value":1}');
  await page.keyboard.press(shortcut);
  await page.keyboard.press("End");
  await page.keyboard.press("Tab");
  await expect.poll(focused).toBe(true);
});
