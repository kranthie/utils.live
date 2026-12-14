import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { inputEditor } from "./input-editor";

test("epoch conversion exports the selected unit at nanosecond precision on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/en/tools/datetime/epoch-converter");
  const editor = inputEditor(page);
  await expect(editor).toBeVisible();
  const unit = page.getByRole("combobox", { name: "Input Unit" });
  if (!(await unit.isVisible())) {
    await page.getByRole("button", { name: /Tool Options|^Options/i }).click();
  }
  await unit.click();
  await page.getByRole("option", { name: "nanoseconds", exact: true }).click();
  await editor.locator(".view-lines").click();
  await page.keyboard.insertText("-1");
  await page.getByRole("tab", { name: "Converted", exact: true }).click();
  await expect(page.locator(".output-status-success")).toBeVisible();
  const downloadable = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const path = await (await downloadable).path();
  if (!path) throw new Error("Missing epoch report download");
  const report = await readFile(path, "utf8");
  expect(report).toContain("1969-12-31T23:59:59.999999999Z");
  expect(report).toContain("Input unit: nanoseconds (selected)");
  expect(report).toContain("Seconds:      -0.000000001");

  await page.getByRole("tab", { name: "Source", exact: true }).click();
  await editor.locator(".view-lines").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("0.1");
  await expect(
    page.getByRole("status").filter({ hasText: /whole nanoseconds/i })
  ).toBeVisible();
  await page.getByRole("tab", { name: /^Converted/ }).click();
  await expect(
    page.getByRole("button", { name: "Download", exact: true })
  ).toHaveCount(0);
});

test("Unix timestamp explains its estimate and recomputes the same input in the chosen unit", async ({
  page,
}) => {
  await page.goto("/en/tools/datetime/unix-timestamp");
  const editor = inputEditor(page);
  await editor.locator(".view-lines").click();
  await page.keyboard.insertText("1");
  const output = page
    .locator(".editor-wrapper")
    .filter({ has: page.locator(".output-status-success") });
  await expect(output).toContainText("1970-01-01T00:00:01.000Z");
  await expect(output).toContainText("estimated");
  const unit = page.getByRole("combobox", { name: "Input Unit" });
  if (!(await unit.isVisible())) {
    await page.getByRole("button", { name: /Tool Options|^Options/i }).click();
  }
  await unit.click();
  await page.getByRole("option", { name: "milliseconds", exact: true }).click();
  await expect(output).toContainText("1970-01-01T00:00:00.001Z");
  await unit.click();
  await page.getByRole("option", { name: "milliseconds", exact: true }).click();
  await expect(unit).toHaveText("milliseconds");
  await expect(output).toContainText("1970-01-01T00:00:00.001Z");
});
