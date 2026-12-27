import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("JSON Diff exports the actual change between adjacent large IDs", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/json/diff");
  for (const [side, id] of [
    ["original", "9007199254740992"],
    ["modified", "9007199254740993"],
  ] as const) {
    await page
      .locator(`#dual-panel-${side} .monaco-editor .view-lines`)
      .click();
    await page.keyboard.insertText(`{"id":${id},"other":"unchanged"}`);
  }
  const output = page.getByRole("region", { name: "Output", exact: true });
  await expect(
    output.getByRole("region", { name: "Diff viewer" })
  ).toContainText("9007199254740993");
  const downloaded = page.waitForEvent("download");
  await output.getByRole("button", { name: "Download", exact: true }).click();
  const file = await downloaded;
  expect(file.suggestedFilename()).toMatch(/\.json$/);
  const path = await file.path();
  if (!path) throw new Error("No JSON Diff download");
  const report = await readFile(path, "utf8");
  expect(report).toMatch(/"oldValue":\s*9007199254740992\b/);
  expect(report).toMatch(/"newValue":\s*9007199254740993\b/);
  expect(report).not.toContain("unchanged");
  expect(JSON.parse(report)).toMatchObject({
    identical: false,
    summary: { total: 1 },
    differences: [{ path: "$.id", type: "changed" }],
  });
  await output
    .getByRole("button", { name: "Copy to clipboard", exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(report);
  await page
    .getByRole("button", { name: "Clear modified", exact: true })
    .click();
  await expect(output.getByRole("button", { name: "Download" })).toHaveCount(0);
});
