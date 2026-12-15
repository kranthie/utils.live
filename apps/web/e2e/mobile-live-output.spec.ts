import { test, expect } from "@playwright/test";
import { inputEditor } from "./input-editor";

test.use({
  viewport: { width: 375, height: 812 },
  isMobile: true,
  hasTouch: true,
});

test("mobile live output updates inline and jumps only when requested", async ({
  page,
}) => {
  await page.goto("/en/tools/json/formatter");
  const editor = inputEditor(page);
  const input = page.getByRole("region", { name: "Input", exact: true });
  const output = page.getByRole("region", { name: "Output", exact: true });
  await editor.locator(".view-lines").tap();
  const topBefore = await page.evaluate(() => window.scrollY);
  await page.keyboard.insertText('{"id":1024}');
  await expect(output.locator(".view-lines")).toContainText("1024");
  await expect(output.locator(".view-line").first()).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBe(topBefore);
  await page.setViewportSize({ width: 375, height: 380 });
  await page.keyboard.press("Backspace");
  await expect(output.locator(".output-status-error")).toBeVisible();
  await expect(output.getByRole("button", { name: "Download" })).toHaveCount(0);
  await page.keyboard.insertText("}");
  await expect(output.locator(".view-lines")).toContainText("1024");
  await page.getByRole("button", { name: "Live output" }).tap();
  await expect(output).toBeFocused();
  await expect(
    output.getByRole("button", { name: "Download" })
  ).toBeInViewport();
  await page.getByRole("button", { name: "Back to input" }).tap();
  await expect(input).toBeFocused();
  await expect(editor.locator(".view-lines")).toContainText("1024");
  await expect(editor).toBeInViewport();
});

test("mobile live output recovers when the same input is restored immediately", async ({
  page,
}) => {
  await page.goto("/en/tools/json/formatter");
  const editor = inputEditor(page);
  const output = page.getByRole("region", { name: "Output", exact: true });
  const text = "7";
  await editor.locator(".view-lines").tap();
  await page.keyboard.insertText(text);
  await expect(output.locator(".view-lines")).toHaveText(text);
  await page.keyboard.press("Backspace");
  await page.keyboard.insertText(text);
  await expect(editor.locator(".view-lines")).toHaveText(text);
  await expect(output.locator(".view-lines")).toHaveText(text);
  await expect(output.getByRole("button", { name: "Download" })).toBeVisible();
});
