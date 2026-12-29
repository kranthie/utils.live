import { readFile } from "node:fs/promises";
import { test, expect, type Page } from "./browser-test";
import { enableTextClipboard } from "./clipboard";
import { inputEditor, selectEditorText } from "./input-editor";

async function insert(page: Page, text: string): Promise<void> {
  await inputEditor(page).locator(".view-lines").click();
  await selectEditorText(page);
  await page.keyboard.insertText(text);
}
async function report(page: Page, extension: string): Promise<string> {
  const download = page.waitForEvent("download");
  await page
    .locator(".result-panel")
    .getByRole("button", { name: "Download", exact: true })
    .click();
  const file = await download;
  expect(file.suggestedFilename().endsWith(extension)).toBe(true);
  return readFile(await file.path(), "utf8");
}

for (const timezoneId of ["America/Los_Angeles", "Asia/Kathmandu"]) {
  test.describe(timezoneId, () => {
    test.use({ timezoneId });
    test("holiday dates, weekdays and the downloaded calendar agree", async ({
      page,
      context,
    }) => {
      await enableTextClipboard(context);
      await page.setViewportSize({ width: 320, height: 740 });
      await page.goto("/en/tools/datetime/holiday-lookup");
      await page.locator("#gen-year").fill("2025");
      const calendar = page.getByRole("region", { name: "Calendar dates" });
      const first = calendar.getByRole("listitem").first();
      await expect(first).toContainText("2025-01-01");
      await expect(first).toContainText("Wed");
      await first.getByRole("button", { name: "Copy 2025-01-01" }).click();
      await expect
        .poll(() => page.evaluate(() => navigator.clipboard.readText()))
        .toBe("2025-01-01");
      expect(await report(page, ".txt")).toContain(
        "2025-01-01 (Wed)  New Year's Day"
      );
      await page.getByRole("button", { name: /^January / }).click();
      await expect(calendar.getByRole("listitem")).toHaveCount(2);
      expect(await report(page, ".txt")).toContain("2025-12-25");
      await calendar.getByRole("button", { name: "All months" }).click();
      await expect(calendar.getByRole("listitem")).toHaveCount(11);
      const forward = page.getByRole("button", { name: "Next year" });
      expect(
        await forward.evaluate((button) => {
          const next = button.getBoundingClientRect();
          const reset =
            button.parentElement!.parentElement!.nextElementSibling!.getBoundingClientRect();
          return reset.left >= next.right || reset.top >= next.bottom;
        })
      ).toBe(true);
      await forward.click();
      await expect(first).toContainText("2026-01-01");
      await page.getByRole("button", { name: "Previous year" }).click();
      await expect(first).toContainText("2025-01-01");
      await page
        .getByRole("button", { name: "International", exact: true })
        .click();
      await expect(calendar.getByRole("listitem")).toHaveCount(10);
      await expect(calendar.getByRole("listitem").last()).toContainText(
        "2025-12-31"
      );
      await page
        .locator(".result-panel")
        .getByRole("button", { name: "JSON array", exact: true })
        .click();
      const json = JSON.parse(await report(page, ".json")) as {
        date: string;
      }[];
      expect(json[0]?.date).toBe("2025-01-01");
      expect(json.at(-1)?.date).toBe("2025-12-31");
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth)
      ).toBe(320);
    });
    test("extract civil dates and shift relative days at the local calendar boundary", async ({
      page,
    }) => {
      await page.clock.setFixedTime(new Date("2024-03-11T06:30:00Z"));
      await page.goto("/en/tools/text/date-extractor");
      await insert(
        page,
        "March 20th, 2024. 29/02/2024. Yesterday, today, tomorrow."
      );
      const out = page.getByRole("region", { name: "Calendar dates" });
      await expect(out.getByRole("listitem")).toHaveCount(5);
      const day = timezoneId === "America/Los_Angeles" ? 10 : 11;
      await expect(out.locator("time")).toHaveText([
        "2024-03-20",
        "2024-02-29",
        ...[day - 1, day, day + 1].map(
          (d) => "2024-03-" + String(d).padStart(2, "0")
        ),
      ]);
    });
  });
}

test("review ambiguous and impossible dates before copying resolved ISO values", async ({
  page,
  context,
}) => {
  await enableTextClipboard(context);
  await page.setViewportSize({ width: 390, height: 814 });
  await page.goto("/en/tools/text/date-extractor");
  await insert(page, "03/04/2026, 29/02/2024, 2025-02-29, Nov. 23rd, 2025");
  const list = page.getByRole("region", { name: "Calendar dates" });
  const first = list.getByRole("listitem").first();
  await expect(first.locator("time")).toHaveText("2026-03-04");
  const choice = page.getByRole("combobox", { name: "Date Order" });
  await choice.click();
  await page.getByRole("option", { name: "Day first", exact: true }).click();
  await expect(first.locator("time")).toHaveText("2026-04-03");
  await choice.click();
  await page
    .getByRole("option", { name: "Flag ambiguous", exact: true })
    .click();
  await expect(first).toContainText("Ambiguous");
  await expect(first).toContainText("2026-03-04");
  await expect(first).toContainText("2026-04-03");
  await first.getByRole("button", { name: "Copy 2026-04-03" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("2026-04-03");
  await expect(list).toContainText("Invalid date");
  await list.getByRole("button", { name: "Copy ISO dates" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("2024-02-29\n2025-11-23");
  const json = JSON.parse(await report(page, ".json")) as {
    dates: { parsed?: string }[];
  };
  expect(json.dates).toHaveLength(4);
  expect(json.dates[0]).not.toHaveProperty("parsed");
  expect(json.dates[2]).not.toHaveProperty("parsed");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390
  );
});

test("page through large date lists and filter the copied values", async ({
  page,
  context,
}) => {
  await enableTextClipboard(context);
  await page.goto("/en/tools/text/date-extractor");
  await insert(
    page,
    Array.from(
      { length: 19 },
      (_, i) => "2028-01-" + String(i + 1).padStart(2, "0")
    ).join(" ")
  );
  const list = page.getByRole("region", { name: "Calendar dates" });
  await expect(list.getByRole("listitem")).toHaveCount(12);
  await list.getByRole("button", { name: "Next dates" }).click();
  await expect(list.getByRole("listitem")).toHaveCount(7);
  await list.getByRole("searchbox").fill("-09");
  await expect(list.getByRole("listitem")).toHaveCount(1);
  await list.getByRole("button", { name: "Copy ISO dates" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("2028-01-09");
  const json = JSON.parse(await report(page, ".json")) as { count: number };
  expect(json.count).toBe(19);
});

test.describe("static calendar", () => {
  test.use({ javaScriptEnabled: false });
  test("year controls stay disabled until the browser can accept edits", async ({
    page,
  }) => {
    await page.goto("/en/tools/datetime/holiday-lookup");
    await expect(page.locator("#gen-year")).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "Next year" })
    ).toBeDisabled();
  });
});
