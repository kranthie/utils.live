import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { inputEditor } from "./input-editor";

test("JSON explorer searches collapsed branches, selects exact values and exports every occurrence", async ({
  page,
  context,
  browserName,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  if (browserName === "chromium")
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/json/tree-viewer");
  const editor = inputEditor(page);
  await editor.locator(".view-lines").click();
  await page.keyboard.insertText(
    '{"a/b~":[{"id":9007199254740993},{"id":1.00e+5}],"x":1,"x":2}'
  );
  const tree = page.getByRole("tree", { name: "JSON structure" });
  const selected = tree.getByRole("treeitem", { selected: true });
  await expect(tree).toBeVisible();
  const find = page.getByRole("searchbox", { name: "Find keys or values" });
  await find.fill("ID");
  await expect(selected).toContainText("9007199254740993");
  await expect(page.getByText("/a~1b~0/0/id", { exact: true })).toBeVisible();
  const copyPointer = page.getByRole("button", { name: "Copy JSON Pointer" });
  if (browserName === "chromium") {
    await copyPointer.click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toBe("/a~1b~0/0/id");
    await page.getByRole("button", { name: "Copy value", exact: true }).click();
    await expect
      .poll(() => page.evaluate(() => navigator.clipboard.readText()))
      .toBe("9007199254740993");
  }
  await find.press("Enter");
  await expect(selected).toContainText("1.00e+5");
  await expect(page.getByText("/a~1b~0/1/id", { exact: true })).toBeVisible();
  await find.fill("none");
  await expect(page.getByText("No matches", { exact: true })).toBeVisible();
  await find.press("Escape");
  await tree.press("End");
  await expect(page.getByText("Duplicate key on this path")).toBeVisible();
  await expect(copyPointer).toHaveCount(0);
  await tree.press("Home");
  await tree.press("ArrowLeft");
  await expect(tree.getByRole("treeitem")).toHaveCount(1);
  await tree.press("ArrowRight");
  await tree.press("ArrowDown");
  await expect(selected).toContainText("a/b~");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
  await page.getByRole("button", { name: "Text", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.txt$/);
  const path = await file.path();
  if (!path) throw new Error("Missing tree export");
  const text = await readFile(path, "utf8");
  expect(text).toContain("9007199254740993");
  expect(text).toContain("1.00e+5");
  expect(text).toContain("x: 1");
  expect(text).toContain("x: 2");
});

test("JSON explorer switches views in Formatter without losing edits or undo history", async ({
  page,
}) => {
  await page.goto("/en/tools/json/formatter");
  const editor = inputEditor(page);
  const output = page.getByRole("region", { name: "Output", exact: true });
  await editor.locator(".view-lines").click();
  await page.keyboard.insertText('{"id":123}');
  await expect(output.locator(".view-lines")).toContainText("123");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.insertText("4");
  await expect(output.locator(".view-lines")).toContainText("1234");
  await output.getByRole("button", { name: "Tree", exact: true }).click();
  const tree = output.getByRole("tree", { name: "JSON structure" });
  await expect(tree).toContainText("1234");
  await editor.locator(".view-lines").click();
  await page.keyboard.press("Control+z");
  await expect(tree).toContainText("123");
  await expect(tree).not.toContainText("1234");
  await output.getByRole("button", { name: "Formatted", exact: true }).click();
  await expect(output.locator(".view-lines")).toContainText("123");
  await expect(output.locator(".view-lines")).not.toContainText("1234");
});
