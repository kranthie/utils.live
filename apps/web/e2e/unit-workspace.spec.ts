import { readFile } from "node:fs/promises";
import { test, expect, type Page } from "./browser-test";
import { enableTextClipboard } from "./clipboard";

async function pick(
  page: Page,
  side: "from" | "to",
  name: string
): Promise<void> {
  await page.locator("#unit-" + side).click();
  const dialog = page.getByRole("dialog", {
    name: side === "from" ? "From" : "To",
    exact: true,
  });
  await dialog.getByRole("combobox").fill(name);
  await dialog.getByRole("option").filter({ hasText: name }).first().click();
}

test("byte counts keep their digits across live results, clipboard and both exports", async ({
  page,
  context,
}) => {
  await enableTextClipboard(context);
  await page.goto("/en/tools/math/data-size-converter");
  await pick(page, "from", "Bytes");
  await pick(page, "to", "Kibibytes");
  const amount = page.locator("#unit-amount");
  const result = page.getByTestId("unit-number");
  const large = "9007199254740993";
  const converted = "8796093022208.0009765625";
  await amount.fill(large);
  await expect(result).toHaveText(converted);
  await page
    .getByRole("button", { name: "Copy value in KiB", exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(converted);
  const text = page.waitForEvent("download");
  await page
    .locator("#panel-output")
    .getByRole("button", { name: "Download", exact: true })
    .click();
  const payload = await text;
  expect(payload.suggestedFilename()).toBe("data-size-converter.txt");
  expect(await readFile(await payload.path(), "utf8")).toBe(converted);
  const saving = page.waitForEvent("download");
  await page.getByRole("button", { name: "CSV", exact: true }).click();
  const file = await saving;
  expect(file.suggestedFilename()).toBe("data-size-converter.csv");
  const csv = await readFile(await file.path(), "utf8");
  expect(csv).toContain("Bytes,B," + large + ",false,true");
  expect(csv).toContain("Kibibytes,KiB," + converted + ",false,false");
  expect(csv.trim().split("\r\n")).toHaveLength(19);
  await page
    .getByRole("button", { name: "Copy value in Bits", exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("72057594037927944");
  await page
    .getByRole("button", { name: "Show result in Bits", exact: true })
    .click();
  await expect(result).toHaveText("72057594037927944");
  await expect(amount).toHaveValue(large);
  const digits = page.getByRole("combobox", {
    name: "Significant digits",
    exact: true,
  });
  await digits.selectOption("4");
  await expect(result).toHaveText("72060000000000000");
  await expect(amount).toHaveValue(large);
  await expect(page.getByRole("img", { name: "Rounded" })).toBeVisible();
  await digits.selectOption("auto");
  await expect(result).toHaveText("72057594037927944");
  await amount.fill("12oops");
  await expect(result).toHaveCount(0);
  await expect(page.locator("#unit-error")).toBeVisible();
  await expect(
    page.getByRole("button", { name: "CSV", exact: true })
  ).toHaveCount(0);
  await expect(
    page.locator("#panel-output").getByRole("button", { name: /Download|Copy/ })
  ).toHaveCount(0);
});

test("a unit swap keeps the amount, protects a draft and shares it with the full text editors", async ({
  page,
}) => {
  await page.goto("/en/tools/math/temperature-converter");
  const amount = page.locator("#unit-amount");
  const result = page.getByTestId("unit-number");
  await amount.fill("32");
  await expect(result).toHaveText("89.6");
  await page.getByRole("button", { name: /^Swap units/ }).click();
  await expect(amount).toHaveValue("32");
  await expect(result).toHaveText("0");
  await page
    .getByRole("button", { name: "Load sample data", exact: true })
    .first()
    .click();
  await page
    .getByRole("dialog", { name: "Replace current input?" })
    .getByRole("button", { name: "Keep editing" })
    .click();
  await expect(amount).toHaveValue("32");
  await page.getByRole("button", { name: "Text", exact: true }).first().click();
  await expect(
    page.locator("#panel-input .monaco-editor .view-lines")
  ).toContainText("32");
  await expect(
    page.locator("#panel-output .output-status-success")
  ).toBeVisible();
  await page.getByRole("button", { name: "Converter", exact: true }).click();
  await expect(result).toHaveText("0");
  await amount.fill("-40");
  await expect(result).toHaveText("-40");
  await page.getByRole("button", { name: "Reset options to defaults" }).click();
  await expect(page.locator("#unit-from")).toContainText("Celsius");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator("#unit-from")).toContainText("Fahrenheit");
  await page
    .getByRole("button", { name: "Clear input", exact: true })
    .first()
    .click();
  await expect(amount).toHaveValue("");
  await expect(result).toHaveCount(0);
});

test("phone layouts preserve saved nautical miles and allow a new nanometer choice", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.emulateMedia({ colorScheme: "dark" });
  await page.addInitScript(() => {
    const key = "utils.live:preferences:";
    const suffix = ":options:math/length-converter";
    if (!localStorage.getItem(key + "v3" + suffix))
      localStorage.setItem(
        key + "v2" + suffix,
        JSON.stringify({ from: "nm", to: "m" })
      );
  });
  await page.goto("/en/tools/math/length-converter");
  await expect(page.locator("#unit-from")).toContainText("Nautical miles");
  await page.locator("#unit-amount").fill("1");
  const result = page.getByTestId("unit-number");
  await expect(result).toHaveText("1852");
  await pick(page, "from", "Nanometers");
  await expect(result).toHaveText("0.000000001");
  await page.reload();
  await expect(page.locator("#unit-from")).toContainText("Nanometers");
  await expect(page.locator("#unit-amount")).toHaveValue("");
  await page.locator("#unit-amount").fill("9".repeat(90));
  await expect(result).toBeVisible();
  await page.getByRole("button", { name: "Live output", exact: true }).click();
  await expect(page.locator("#panel-output")).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
  const a = await page.locator("#panel-input").boundingBox();
  const b = await page.locator("#panel-output").boundingBox();
  expect(a!.y + a!.height).toBeLessThanOrEqual(b!.y + 1);
});

test("developer pairs change units without overwriting the value or remembered choices", async ({
  page,
}) => {
  await page.goto("/en/tools/math/time-unit-converter");
  const amount = page.locator("#unit-amount");
  await amount.fill("1.025e3");
  await page
    .getByRole("group", { name: "Common pairs" })
    .getByRole("button", { name: /^ms\s*s$/ })
    .click();
  await expect(amount).toHaveValue("1.025e3");
  await expect(page.getByTestId("unit-number")).toHaveText("1.025");
  await page
    .getByRole("button", { name: "Clear input", exact: true })
    .first()
    .click();
  await page
    .getByRole("button", { name: "Load sample data", exact: true })
    .first()
    .click();
  await expect(page.getByTestId("unit-number")).toHaveText("60");
  await page.reload();
  await expect(page.locator("#unit-from")).toContainText("Milliseconds");
  await expect(amount).toHaveValue("");
});

test("currency warns before input and keeps its example-rate label on exports", async ({
  page,
  context,
}) => {
  await enableTextClipboard(context);
  await page.goto("/en/tools/math/currency-converter");
  await expect(page.getByText(/^Illustrative rates only/)).toBeVisible();
  await page.locator("#unit-amount").fill("1000");
  await expect(page.getByTestId("unit-number")).toHaveText("925.93");
  await page
    .getByRole("button", { name: "Copy value in EUR", exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("static approximate exchange rates");
  const saving = page.waitForEvent("download");
  await page.getByRole("button", { name: "CSV", exact: true }).click();
  expect(await readFile(await (await saving).path(), "utf8")).toContain(
    "Euro,EUR,925.93,true,Illustrative only"
  );
});
