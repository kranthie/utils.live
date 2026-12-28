import { test, expect, type Page } from "@playwright/test";
import { inputEditor } from "./input-editor";

async function typeInput(page: Page, text: string): Promise<void> {
  await inputEditor(page).locator(".view-lines").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(text);
}

test("epoch values can be copied at full precision in another time zone", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/en/tools/datetime/epoch-converter");
  await typeInput(page, "1969-12-31T23:59:59.999999999Z");
  const out = page.locator("#panel-output");
  await expect(out).toContainText("-0.000000001");
  await out
    .getByRole("combobox", { name: "Display time zone" })
    .selectOption("Asia/Tokyo");
  await expect(out).toContainText("08:59:59.999999999 GMT+09:00");
  await out.getByRole("button", { name: "Copy Nanoseconds" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("-1");
  await out.getByRole("button", { name: "Report", exact: true }).click();
  await expect(out.locator(".view-lines")).toContainText("1969-12-31");
  await out.getByRole("button", { name: "Values", exact: true }).click();
  await expect(
    out.getByRole("combobox", { name: "Display time zone" })
  ).toHaveValue("Asia/Tokyo");
  await page.getByRole("button", { name: "Unix epoch", exact: true }).click();
  await expect(out).toContainText("1970-01-01T00:00:00.000Z");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(out).toContainText("-0.000000001");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});

test("native UTC input and Now preserve the selected timestamp unit with an undo path", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/en/tools/datetime/unix-timestamp");
  const unit = page.getByRole("combobox", { name: "Input Unit" });
  await unit.click();
  await page.getByRole("option", { name: "nanoseconds", exact: true }).click();
  await page.getByRole("button", { name: "Pick a date or time" }).click();
  const form = page.getByRole("form", { name: "Pick a date or time" });
  await form.locator("input[type=date]").fill("2025-01-01");
  await form.locator("input[type=time]").fill("00:00:15");
  await form.getByRole("button", { name: "Use value" }).click();
  const editor = inputEditor(page).locator(".view-lines");
  await expect(editor).toContainText("1735689615000000000");
  const out = page.locator("#panel-output");
  await expect(out).toContainText("2025-01-01T00:00:15.000Z");
  await page.getByRole("button", { name: "Now", exact: true }).click();
  await expect(editor).not.toContainText("1735689615000000000");
  await expect(out).toContainText("nanoseconds (selected)");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(editor).toContainText("1735689615000000000");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375
  );
});

test("UTC converter handles repeated wall times and clears a stale export", async ({
  page,
}) => {
  await page.goto("/en/tools/datetime/utc-converter");
  const out = page.locator("#panel-output");
  await typeInput(page, "2026-11-01T01:30");
  await expect(out).toContainText("occurs twice");
  const occurrence = page.getByRole("combobox", { name: "Repeated Time" });
  await occurrence.click();
  await page.getByRole("option", { name: "later", exact: true }).click();
  await expect(out).toContainText("2026-11-01T06:30:00.000Z");
  await typeInput(page, "2026-03-08T02:45");
  await expect(out.getByRole("button", { name: "Download" })).toHaveCount(0);
  await expect(out).toContainText("does not exist");
  await page.getByRole("combobox", { name: "Direction" }).click();
  await page.getByRole("option", { name: "from-utc", exact: true }).click();
  await expect(out).toContainText("2026-03-08T02:45:00.000Z");
});

test("both date fields stay visible on phones and preserve a date-time draft", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 770 });
  await page.goto("/en/tools/datetime/workdays-calculator");
  const first = page
    .locator("#panel-input")
    .getByLabel("Start date", { exact: true });
  const last = page
    .locator("#panel-input")
    .getByLabel("End date", { exact: true });
  await expect(first).toBeEnabled();
  await expect(last).toBeVisible();
  await first.fill("2026-01-02");
  await last.fill("2026-01-05");
  const out = page.locator("#panel-output");
  await expect(out).toContainText("Both dates included");
  await expect(
    out.locator("dl").locator("div.time-row").filter({ hasText: "Total days" })
  ).toContainText("4");
  await page
    .getByRole("button", { name: "Swap original and modified" })
    .click();
  await expect(first).toHaveValue("2026-01-05");
  await page
    .locator("#panel-input")
    .getByRole("button", { name: "Text", exact: true })
    .click();
  const panel = page.locator("#dual-panel-original");
  await expect(panel.locator(".view-lines")).toContainText("2026-01-05");
  await panel.locator(".view-lines").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText("2026-01-05T01:30:00Z");
  await expect(
    page
      .locator("#panel-input")
      .getByRole("button", { name: "Date", exact: true })
  ).toBeDisabled();
  await expect(out).toContainText("Both dates included");
  await page
    .getByRole("button", { name: "Swap Start date and End date" })
    .click();
  await expect(panel.locator(".view-lines")).toContainText("2026-01-02");
  await page.getByRole("tab", { name: "End date", exact: true }).click();
  await expect(page.locator("#dual-panel-modified .view-lines")).toContainText(
    "2026-01-05T01:30:00Z"
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});

test("duration inputs allow signed times beyond a day and exact fractional seconds", async ({
  page,
}) => {
  await page.goto("/en/tools/datetime/duration-calculator");
  const a = page
    .locator("#panel-input")
    .getByLabel("First duration", { exact: true });
  await expect(a).toBeEnabled();
  await a.fill("-36:00:00.5");
  await page
    .locator("#panel-input")
    .getByLabel("Second duration", { exact: true })
    .fill("0.2");
  const out = page.locator("#panel-output");
  await expect(out).toContainText("-36:00:00.3");
  await expect(out).toContainText("-129600.3");
  await a.fill("12:62:00");
  await expect(
    out.getByRole("button", { name: "Download", exact: true })
  ).toHaveCount(0);
  await expect(out).toContainText("Use HH:MM:SS");
});
