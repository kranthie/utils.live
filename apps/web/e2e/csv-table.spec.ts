import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { inputEditor } from "./input-editor";
import { chooseTheme } from "./theme-helpers";

async function enter(page: Page, tool: string, source: string): Promise<void> {
  await page.goto("/en/tools/" + tool);
  await inputEditor(page).locator(".view-lines").click();
  await page.keyboard.insertText(source);
  await expect(page.locator(".output-status-success")).toBeVisible();
}

async function download(page: Page): Promise<string> {
  const save = page.waitForEvent("download");
  await page
    .locator("#panel-output")
    .getByRole("button", { name: "Download", exact: true })
    .click();
  return readFile(await (await save).path(), "utf8");
}

test("the viewer searches, sorts and copies exact values without changing the original report", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/csv/viewer");
  await expect(inputEditor(page)).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles({
    name: "records.csv",
    mimeType: "text/csv",
    buffer: Buffer.from(
      'id,id,note\n0008,9007199254740994,"a,b"\n0002,9007199254740993,"left\nright"'
    ),
  });
  const table = page.getByRole("table", { name: "Table" });
  const ids = table.getByRole("button", { name: "id", exact: true });
  await expect(ids).toHaveCount(2);
  await ids.nth(1).click();
  await expect(table.locator("tbody tr").first()).toContainText("0002");
  await table.getByRole("button", { name: "0002" }).click();
  await page.keyboard.press("ArrowRight");
  await expect(
    table.getByRole("button", { name: "9007199254740993" })
  ).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await page.getByRole("button", { name: "Copy cell" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("left\nright");
  await page.getByRole("searchbox", { name: "Search preview" }).fill("a,B");
  await expect(table.locator("tbody tr")).toHaveCount(1);
  const report = await download(page);
  expect(report).toContain("a,b");
  expect(report).toContain("left\nright");
  expect(report.indexOf("0008")).toBeLessThan(report.indexOf("0002"));
  await page
    .locator("#panel-output")
    .getByRole("button", { name: "Text", exact: true })
    .click();
  await expect(page.locator("#panel-output .monaco-editor")).toBeVisible();
});

test("paged rows and columns fit on a narrow screen in both themes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 750 });
  const csv = Array.from({ length: 102 }, (_, row) =>
    Array.from({ length: 21 }, (_, column) =>
      row ? "r" + row + "c" + column : "key" + column
    ).join(",")
  ).join("\n");
  await enter(page, "csv/viewer", csv);
  await expect(page.getByText("First 100 of 101 rows")).toBeVisible();
  await page
    .getByRole("group", { name: /^Rows 1–25/ })
    .getByRole("button", { name: "Next" })
    .click();
  await page
    .getByRole("group", { name: /^Columns 1–20/ })
    .getByRole("button", { name: "Next" })
    .click();
  const cell = page.getByRole("button", { name: "r26c20", exact: true });
  await cell.click();
  for (const theme of ["Light", "Dark"] as const) {
    await chooseTheme(page, theme);
    await expect(cell).toBeVisible();
    await expect(page.locator(".csv-cell code")).toHaveText("r26c20");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBe(320);
  }
  await page.getByRole("button", { name: "Expand result" }).click();
  await expect(page.getByRole("dialog").getByRole("table")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(cell).toBeVisible();
});

test("the condition builder quotes exact IDs and hands filtered rows to JSON", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await enter(
    page,
    "csv/filter",
    "first name,local id\nAda,0002\nBo,2\nEli,0001"
  );
  const filter = page.getByRole("region", { name: "Filter rows" });
  await filter
    .getByRole("combobox", { name: "Column" })
    .selectOption("local id");
  await filter.getByRole("combobox", { name: "Condition" }).selectOption("==");
  await filter.getByRole("textbox", { name: "Value" }).fill("0002");
  await filter.getByRole("button", { name: "Apply" }).click();
  await expect(filter).toContainText("Kept 1 of 3 rows");
  expect(await download(page)).toBe("first name,local id\r\nAda,0002");
  await page
    .locator("#panel-output")
    .getByRole("button", { name: "Table", exact: true })
    .click();
  await expect(page.getByRole("table", { name: "Table" })).toContainText(
    "0002"
  );
  await expect(page.getByRole("table", { name: "Table" })).not.toContainText(
    "Eli"
  );
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toMatch(
    /0002|local id/
  );
  await page
    .getByRole("button", { name: "Convert filtered rows to JSON" })
    .click();
  await expect(page).toHaveURL(/\/tools\/csv\/to-json\/?$/);
  expect(JSON.parse(await download(page))).toEqual([
    { "first name": "Ada", "local id": "0002" },
  ]);
});

test("converter previews preserve the CSV export including leading zeros and commas", async ({
  page,
}) => {
  await enter(
    page,
    "json/to-csv",
    '[{"id":"0004","title":"Hello, World"},{"id":"0023","title":"Second"}]'
  );
  const initial = await download(page);
  await page
    .locator("#panel-output")
    .getByRole("button", { name: "Table", exact: true })
    .click();
  const table = page.getByRole("table", { name: "Table" });
  await expect(table).toContainText("Hello, World");
  await expect(table).toContainText("0004");
  await page.getByRole("searchbox", { name: "Search preview" }).fill("Second");
  await expect(table).not.toContainText("0004");
  expect(await download(page)).toBe(initial);
});
