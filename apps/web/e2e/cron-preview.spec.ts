import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { inputEditor } from "./input-editor";

test("cron preview exports both UTC instants of a repeated local time", async ({
  page,
}) => {
  await page.goto("/en/tools/datetime/cron-next-runs");
  const editor = inputEditor(page);
  await expect(editor).toBeVisible();
  const zone = page.getByRole("textbox", { name: "Time Zone" });
  if (!(await zone.isVisible()))
    await page.getByRole("button", { name: /Tool Options|^Options/i }).click();
  await zone.fill("America/New_York");
  await page
    .getByRole("textbox", { name: "Start After" })
    .fill("2026-11-01T00:00:00Z");
  await editor.locator(".view-lines").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("30 1 * * *");
  await expect(page.locator(".output-status-success")).toBeVisible();
  const downloadable = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const path = await (await downloadable).path();
  if (!path) throw new Error("Missing cron preview download");
  const output = await readFile(path, "utf8");
  expect(output).toContain("America/New_York");
  expect(output).toContain("Starting after 2026-11-01T00:00:00.000Z");
  expect(output).toMatch(/01:30 GMT-04:00.*2026-11-01T05:30:00.000Z/);
  expect(output).toMatch(/01:30 GMT-05:00.*2026-11-01T06:30:00.000Z/);
});
