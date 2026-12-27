import { readFile } from "node:fs/promises";
import { expect, test, type Locator } from "@playwright/test";
import { inputEditor } from "./input-editor";
import { chooseTheme, minimumContrast } from "./theme-helpers";

test("CSV to JSON downloads typed values without changing identifiers or dates", async ({
  page,
}) => {
  await page.goto("/en/tools/csv/to-json");
  await inputEditor(page).locator(".view-lines").click();
  await page.keyboard.insertText(
    "zip,id,quantity,active,created\n02108,9007199254740993,5,true,2026-03-01T14:00:00-05:00"
  );
  await expect(page.locator(".output-status-success")).toBeVisible();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/\.json$/);
  const path = await download.path();
  if (!path) throw new Error("Missing JSON download");
  expect(JSON.parse(await readFile(path, "utf8"))).toEqual([
    {
      zip: "02108",
      id: "9007199254740993",
      quantity: 5,
      active: true,
      created: "2026-03-01T14:00:00-05:00",
    },
  ]);
});

test("column choices recover from conversion errors and update downloaded JSON", async ({
  page,
}) => {
  await page.goto("/en/tools/csv/to-json");
  const editor = inputEditor(page).locator(".view-lines");
  await editor.click();
  const input =
    "zip,id,amount,active\n02108,9007199254740993,0017,true\n90210,18,20,false";
  await page.keyboard.insertText(input);
  const preview = page.getByRole("region", { name: "Column types" });
  const typeFor = (name: string): Locator =>
    preview.getByRole("combobox", { name: "Type for " + name, exact: true });
  const download = page.getByRole("button", { name: "Download", exact: true });
  await expect(preview).toContainText("02108 · 90210");
  await expect(typeFor("zip")).toHaveAccessibleDescription(
    "Detected Mixed 02108 · 90210"
  );
  await typeFor("zip").selectOption("text");
  await typeFor("amount").selectOption("number");
  await typeFor("active").selectOption("boolean");
  await typeFor("id").selectOption("number");
  await expect(preview).toContainText("Data row 1, column “id”");
  await expect(download).toBeHidden();
  await typeFor("id").selectOption("text");
  await expect(preview).not.toContainText("Data row 1");
  const downloading = page.waitForEvent("download");
  await download.click();
  const path = await (await downloading).path();
  if (!path) throw new Error("Missing JSON download");
  expect(JSON.parse(await readFile(path, "utf8"))).toEqual([
    { zip: "02108", id: "9007199254740993", amount: 17, active: true },
    { zip: "90210", id: "18", amount: 20, active: false },
  ]);

  await preview.getByRole("button", { name: "Reset column types" }).click();
  await expect(typeFor("zip")).toHaveValue("auto");
  await typeFor("zip").selectOption("number");
  await page.getByRole("button", { name: "Clear input" }).click();
  await expect(preview).toBeHidden();
  await editor.click();
  await page.keyboard.insertText("zip,code\n00123,private-csv-sample");
  await expect(typeFor("code")).toBeVisible();
  await expect(typeFor("zip")).toHaveValue("auto");
  await typeFor("zip").selectOption("number");
  await page.getByRole("button", { name: /^Options/ }).click();
  const header = page.getByRole("switch", { name: /^Header/ });
  await header.click();
  await expect(typeFor("Column 1")).toHaveValue("auto");
  await header.click();
  await expect(typeFor("zip")).toHaveValue("auto");
  await typeFor("zip").selectOption("text");
  await page.getByRole("textbox", { name: /^Delimiter/ }).fill(",");
  await expect(typeFor("zip")).toHaveValue("auto");
  const stored = await page.evaluate(() => JSON.stringify(localStorage));
  expect(stored).not.toMatch(/private-csv-sample|columnTypes|previewStart/);
});

test("narrow screens can edit all columns of a wide CSV in either theme", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 750 });
  await page.goto("/en/tools/csv/to-json");
  await inputEditor(page).locator(".view-lines").click();
  const keys = Array.from({ length: 13 }, (_, i) => "key" + i);
  const values = keys.map(() => "0005");
  values[0] = "x".repeat(220);
  await page.keyboard.insertText(keys.join(",") + "\n" + values.join(","));
  const preview = page.getByRole("region", { name: "Column types" });
  await expect(preview).toContainText("Columns 1–12 of 13");
  for (const theme of ["Light", "Dark"] as const) {
    await chooseTheme(page, theme);
    await expect(
      preview.getByRole("combobox", { name: "Type for key0" })
    ).toBeVisible();
    await expect
      .poll(() => minimumContrast(preview.locator("code, label, select")))
      .toBeGreaterThanOrEqual(4.5);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBe(320);
  }
  await preview.getByRole("button", { name: "Next" }).click();
  await expect(preview).toContainText("Columns 13–13 of 13");
  const last = preview.getByRole("combobox", { name: "Type for key12" });
  await last.selectOption("number");
  await preview.getByRole("button", { name: "Previous" }).click();
  await expect(preview).toContainText("Columns 1–12 of 13");
  await preview.getByRole("button", { name: "Next" }).click();
  await expect(last).toHaveValue("number");
});
