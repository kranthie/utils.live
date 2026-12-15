import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

for (const width of [375, 1280]) {
  test(`JSON Schema validation labels the data and schema inputs at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 812 });
    await page.goto("/en/tools/json/json-schema-validator-tool");
    await expect(
      page.getByRole("button", { name: "Swap JSON data and JSON Schema" })
    ).toBeVisible();
    const schema = '{"type":"object","required":["id"]}';
    for (const [label, value] of [
      ["JSON data", '{"id":7}'],
      ["JSON Schema", schema],
    ] as const) {
      if (width === 375) {
        await page.getByRole("tab", { name: label, exact: true }).click();
        await expect(
          page.getByRole("tabpanel", { name: label, exact: true })
        ).toBeVisible();
      }
      await expect(
        page.locator(".editor-header").getByText(label, { exact: true })
      ).toBeVisible();
      const editor = page.getByRole("region", { name: `Enter ${label}...` });
      await editor.locator(".view-lines").click();
      await page.keyboard.insertText(value);
    }
    const downloading = page.waitForEvent("download");
    await page.getByRole("button", { name: "Download", exact: true }).click();
    const path = await (await downloading).path();
    if (!path) throw new Error("Missing validation report");
    const report = JSON.parse(await readFile(path, "utf8")) as {
      original: string;
      modified: string;
    };
    expect(report.original).toMatch(/^VALID\b/);
    expect(JSON.parse(report.modified)).toEqual(JSON.parse(schema));
  });
}
