import { readFile } from "node:fs/promises";
import { test, expect, type Page } from "@playwright/test";

async function save(page: Page): Promise<{ name: string; content: string }> {
  const downloading = page.waitForEvent("download");
  await page
    .locator("#panel-output")
    .getByRole("button", { name: "Download", exact: true })
    .click();
  const file = await downloading;
  return {
    name: file.suggestedFilename(),
    content: await readFile(await file.path(), "utf-8"),
  };
}

test("two example inputs are readable separately and populate both word-overlap editors", async ({
  page,
}) => {
  await page.goto("/en/tools/text/semantic-diff");
  await expect(
    page
      .locator('section[aria-labelledby="examples"]')
      .getByText("First text", { exact: true })
  ).toBeVisible();
  await page.getByRole("button", { name: "Load sample data" }).click();
  await expect(page.locator("#dual-panel-original .view-lines")).toContainText(
    "JavaScript"
  );
  await expect(page.locator("#dual-panel-modified .view-lines")).toContainText(
    "Python"
  );
  const saved = await save(page);
  expect(saved.name).toMatch(/\.json$/);
  expect(
    (JSON.parse(saved.content) as { commonWords: string[] }).commonWords
  ).toContain("programming");
});

test("a merge downloads a usable package.json and offers a separate summary", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 750 });
  await page.goto("/en/tools/code/package-json-merger");
  await page.getByRole("button", { name: "Load sample data" }).click();
  const manifest = await save(page);
  expect(manifest.name).toBe("package.json");
  expect(JSON.parse(manifest.content)).toEqual({
    name: "app",
    dependencies: { react: "^18.0.0", lodash: "^4.17.0" },
    devDependencies: { vitest: "^1.0.0" },
  });
  await page.getByRole("button", { name: "Expand result" }).click();
  const dialog = page.getByRole("dialog", { name: "Output" });
  await dialog.getByRole("button", { name: "Report", exact: true }).click();
  const info = await save(page);
  expect(info.name).toBe("merge-summary.md");
  expect(info.content).toContain("Added keys: devDependencies");
  await page.keyboard.press("Escape");
  await expect(dialog).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});

test("a slow file cannot replace a later sample or swapped input", async ({
  page,
}) => {
  await page.addInitScript(() => {
    File.prototype.text = async function (this: File): Promise<string> {
      const data = await Blob.prototype.text.call(this);
      if (this.name === "delayed.txt") {
        document.documentElement.dataset.pending = "true";
        await new Promise((done) =>
          window.addEventListener("release-file", done, { once: true })
        );
        document.documentElement.dataset.finished = "true";
      }
      return data;
    };
  });
  await page.goto("/en/tools/text/diff");
  const first = page.locator("#dual-panel-original");
  const second = page.locator("#dual-panel-modified");
  await expect(first.locator(".monaco-editor")).toBeVisible();
  await first.locator("input[type=file]").setInputFiles({
    name: "delayed.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("late update"),
  });
  await expect(page.locator("html")).toHaveAttribute("data-pending", "true");
  await page.getByRole("button", { name: "Load sample data" }).click();
  await expect(first.locator(".view-lines")).toContainText("quick");
  await page
    .getByRole("button", { name: "Swap original and modified" })
    .click();
  await expect(second.locator(".view-lines")).toContainText("quick");
  await page.evaluate(() => window.dispatchEvent(new Event("release-file")));
  await expect(page.locator("html")).toHaveAttribute("data-finished", "true");
  await expect(page.locator(".output-status-success")).toBeVisible();
  await expect(first.locator(".view-lines")).toContainText("slow");
  await expect(first).not.toContainText("delayed.txt");
});

test("the second input is keyboard accessible and a merged CSV can be inspected as a table", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 760 });
  await page.goto("/en/tools/csv/merge");
  await page.getByRole("button", { name: "Load sample data" }).click();
  await page.getByRole("tab", { name: "First CSV" }).press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Second CSV" })).toBeFocused();
  await expect(
    page.getByRole("tabpanel", { name: "Second CSV" })
  ).toBeVisible();
  const output = page.locator("#panel-output");
  await output.getByRole("button", { name: "Table", exact: true }).click();
  await expect(output.getByRole("table", { name: "Table" })).toContainText(
    "Alice"
  );
  const report = await save(page);
  expect(report.name).toMatch(/\.csv$/);
  expect(report.content).toContain("Alice");
});

test("a date interval returns calculated durations and plain text", async ({
  page,
}) => {
  await page.goto("/en/tools/datetime/date-difference");
  await page.getByRole("button", { name: "Load sample data" }).click();
  const text = await save(page);
  expect(text.name).toMatch(/\.txt$/);
  expect(text.content).toContain("2025-01-15");
  expect(text.content).toMatch(/166 days|days:\s*166/i);
});

test("phone input tabs use arrow keys and Swap is a separate action", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 760 });
  await page.goto("/en/tools/json/diff");
  const list = page.getByRole("tablist", { name: "Input panels" });
  await expect(list.getByRole("button")).toHaveCount(0);
  const tabs = list.getByRole("tab");
  await expect(tabs).toHaveCount(2);
  await tabs.first().focus();
  await page.keyboard.press("ArrowRight");
  await expect(tabs.last()).toBeFocused();
  await expect(tabs.last()).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: /^Swap / })).toBeFocused();
});
