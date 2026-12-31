import { readFile } from "node:fs/promises";
import { test, expect } from "./browser-test";
import { isolateClipboard } from "./clipboard";
import { inputEditor, selectEditorText } from "./input-editor";

test("GCD steps carry the divisor forward and the download retains the original report", async ({
  page,
  context,
}) => {
  await isolateClipboard(context);
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/en/tools/math/gcd-lcm-calculator");
  const editor = inputEditor(page).locator(".view-lines");
  const steps = page.getByRole("region", { name: "Steps", exact: true });
  await editor.click();
  await page.keyboard.insertText("12,-18,20");
  await expect(steps).toContainText("18 = 1 × 12 + 6");
  await expect(steps).toContainText("GCD(6, 20) = 2");
  await steps
    .getByRole("button", { name: "Copy Least common multiple" })
    .click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("180");
  const download = page.waitForEvent("download");
  await page
    .locator("#panel-output")
    .getByRole("button", { name: "Download", exact: true })
    .click();
  expect(await readFile(await (await download).path(), "utf8")).toBe(
    "GCD(12, -18, 20) = 2\nLCM(12, -18, 20) = 180"
  );
  await editor.click();
  await selectEditorText(page);
  await page.keyboard.insertText("0,0");
  await expect(steps).toContainText("The LCM is zero.");
  await expect(steps).not.toContainText("÷ 0");
  await editor.click();
  await selectEditorText(page);
  await page.keyboard.insertText("100000000,100000001");
  await expect(steps).toContainText("10000000100000000");
  await page.getByRole("button", { name: "Report", exact: true }).click();
  await expect(page.locator("#panel-output .view-lines")).toContainText(
    "10000000100000000"
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});

for (const [name, ext, start, end] of [
  ["ical", "ics", "VCALENDAR", "END:VCALENDAR"],
  ["vcard", "vcf", "VCARD", "END:VCARD"],
] as const) {
  test(
    name + " downloads an importable file with CRLF separators",
    async ({ page }) => {
      await page.goto("/en/tools/datetime/" + name + "-generator");
      await page
        .getByRole("button", { name: "Load Example", exact: true })
        .first()
        .click();
      const download = page.waitForEvent("download");
      await page
        .locator("#panel-output")
        .getByRole("button", { name: "Download", exact: true })
        .click();
      const file = await download;
      expect(file.suggestedFilename().endsWith("." + ext)).toBe(true);
      const text = await readFile(await file.path(), "utf8");
      expect(text.startsWith("BEGIN:" + start + "\r\n")).toBe(true);
      expect(text.endsWith(end + "\r\n")).toBe(true);
      for (const line of text.split("\r\n")) {
        expect(line).not.toMatch(/[\r\n]/);
        expect(Buffer.byteLength(line)).toBeLessThanOrEqual(75);
      }
    }
  );
}
