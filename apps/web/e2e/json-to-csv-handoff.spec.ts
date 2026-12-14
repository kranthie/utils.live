import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { inputEditor } from "./input-editor";

test("JSON Path exports the selected rows to a lossless CSV download", async ({
  page,
}) => {
  await page.goto("/en/tools/json/path-query");
  const editor = inputEditor(page);
  await editor.locator(".view-lines").click();
  const selected =
    '[{"id":9007199254740993,"postal":"00127"},{"id":2,"region":"EU"}]';
  await page.keyboard.insertText(
    `{"orders":${selected},"empty":[],"ignored":"outside selection"}`
  );
  const query = page.getByRole("textbox", { name: "Query path", exact: true });
  const exportRows = page.getByRole("button", {
    name: "Export these rows as CSV",
  });
  await query.fill("$.orders");
  await expect(exportRows).toBeVisible();

  const pointer = page.getByRole("group", {
    name: "JSON Pointer",
    exact: true,
  });
  for (const [path, expected] of [
    ["$.orders[0]", "/orders/0"],
    ["$.empty", "/empty"],
  ] as const) {
    await query.fill(path);
    await expect(pointer.locator("code")).toHaveText(expected);
    await expect(exportRows).toHaveCount(0);
  }
  await query.fill("$.missing");
  await expect(page.getByText(/Path not found/).first()).toBeVisible();
  await expect(exportRows).toHaveCount(0);

  await query.fill("$.orders");
  await exportRows.click();
  await expect(page).toHaveURL(/\/tools\/json\/to-csv\/?$/);
  await expect(inputEditor(page).locator(".view-lines")).toContainText(
    "9007199254740993"
  );
  await expect(page.locator(".output-status-success")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const file = await download;
  expect(file.suggestedFilename()).toMatch(/\.csv$/);
  const path = await file.path();
  if (!path) throw new Error("Missing CSV download");
  expect(await readFile(path, "utf8")).toBe(
    '"id","postal","region"\n"9007199254740993","00127",\n"2",,"EU"'
  );
});
