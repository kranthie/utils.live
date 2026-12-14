import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { inputEditor } from "./input-editor";

test("JSON Path Query downloads exact source, copies its pointer and rejects incomplete queries", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/json/path-query");
  const editor = inputEditor(page);
  await editor.locator(".view-lines").click();
  const selected = String.raw`{"id":9007199254740993, "text":"\u0061","scale":1.00e-12}`;
  await page.keyboard.insertText(`{"catalog/2026~":[${selected}]}`);
  const query = page.getByRole("textbox", { name: "Query path", exact: true });
  await query.fill('$["catalog/2026~"][0]');
  const pointer = page.getByRole("group", {
    name: "JSON Pointer",
    exact: true,
  });
  await expect(pointer).toContainText("/catalog~12026~0/0");
  await pointer.getByRole("button").click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("/catalog~12026~0/0");

  const downloaded = page.waitForEvent("download");
  const save = page.getByRole("button", { name: "Download", exact: true });
  await save.click();
  const file = await downloaded;
  expect(file.suggestedFilename()).toMatch(/\.json$/);
  const path = await file.path();
  if (!path) throw new Error("Missing downloaded JSON");
  expect(await readFile(path, "utf8")).toBe(selected);
  await query.fill('$["catalog/2026~"][');
  await expect(
    page.getByText(/Invalid query at character/).first()
  ).toBeVisible();
  await expect(pointer).toHaveCount(0);
  await expect(save).toBeHidden();

  await query.fill('$["missing"]');
  await expect(page.getByText(/Path not found/).first()).toBeVisible();
  await query.fill("$");
  await expect(pointer).toContainText("Root (empty pointer)");
  await pointer.getByRole("button").click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("");
});
