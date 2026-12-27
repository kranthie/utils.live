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

for (const width of [1280, 320]) {
  test(`JSON Diff copies pointers and exports an exact patch at ${width}px`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width, height: 850 });
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await page.goto("/en/tools/json/diff");
    for (const [side, value] of [
      [
        "original",
        '{"a/b~1":9007199254740992,"items":[1,2,3],"other":"unchanged"}',
      ],
      [
        "modified",
        '{"a/b~1":9007199254740993,"items":[1],"other":"unchanged"}',
      ],
    ] as const) {
      if (width < 768) await page.locator(`#dual-tab-${side}`).click();
      await page
        .locator(`#dual-panel-${side} .monaco-editor .view-lines`)
        .click();
      await page.keyboard.insertText(value);
    }
    const output = page.getByRole("region", { name: "Output", exact: true });
    await output.getByRole("button", { name: "Changes (3)" }).click();
    const changes = output.getByRole("region", { name: "JSON changes" });
    await expect(changes.getByRole("listitem")).toHaveCount(3);
    await expect(changes.locator("pre").allTextContents()).resolves.toEqual([
      "9007199254740992",
      "9007199254740993",
      "3",
      "2",
    ]);
    await changes
      .getByRole("button", { name: "Copy JSON Pointer /a~1b~01" })
      .click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toBe("/a~1b~01");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBeLessThanOrEqual(width);

    await output.getByRole("button", { name: "JSON Patch" }).click();
    const download = page.waitForEvent("download");
    await output.getByRole("button", { name: "Download", exact: true }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("json-diff.patch.json");
    const path = await file.path();
    if (!path) throw new Error("No JSON Patch download");
    const patch = await readFile(path, "utf8");
    expect(patch).toContain('"value": 9007199254740993');
    expect(JSON.parse(patch)).toMatchObject([
      { op: "replace", path: "/a~1b~01" },
      { op: "remove", path: "/items/2" },
      { op: "remove", path: "/items/1" },
    ]);
    await output
      .getByRole("button", { name: "Copy to clipboard", exact: true })
      .click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toBe(patch);
    await output.getByRole("button", { name: "Lines", exact: true }).click();
    await expect(
      output.getByRole("region", { name: "Diff viewer" })
    ).toContainText("unchanged");
    await page
      .getByRole("button", { name: "Clear modified", exact: true })
      .click();
    await expect(output.getByRole("button", { name: /^Download/ })).toHaveCount(
      0
    );
  });
}
