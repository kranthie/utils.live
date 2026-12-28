import { enableTextClipboard } from "./clipboard";
import { uploadText } from "./input-editor";
import { readFile } from "node:fs/promises";
import { test, expect, type Page } from "./browser-test";

async function sample(page: Page, id: string): Promise<void> {
  await page.goto("/en/tools/" + id);
  await page.getByRole("button", { name: "Load sample data" }).click();
  await expect(
    page.locator("#panel-output .output-status-success")
  ).toBeVisible();
}

async function save(page: Page): Promise<{ name: string; text: string }> {
  const downloading = page.waitForEvent("download");
  await page
    .locator("#panel-output")
    .getByRole("button", { name: "Download", exact: true })
    .click();
  const file = await downloading;
  return {
    name: file.suggestedFilename(),
    text: await readFile(await file.path(), "utf8"),
  };
}

test("word comparisons highlight the individual edits and preserve the JSON report", async ({
  page,
}) => {
  await sample(page, "text/diff");
  const out = page.locator("#panel-output");
  await expect(out.getByLabel("Original content").locator("mark")).toHaveText([
    "quick",
    "fox",
  ]);
  await expect(out.getByLabel("Modified content").locator("mark")).toHaveText([
    "slow",
    "cat",
  ]);
  await out.getByRole("button", { name: "Report", exact: true }).click();
  const report = await save(page);
  expect(report.name).toMatch(/\.json$/);
  expect(JSON.parse(report.text)).toMatchObject({
    identical: false,
    stats: { additions: 2, deletions: 2 },
  });
});

test("the unified mobile view can isolate edits and download a patch without a trailing newline", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await sample(page, "git/git-diff-viewer");
  const out = page.locator("#panel-output");
  await expect(out.getByRole("button", { name: "Unified" })).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  await expect(out).toContainText("localhost");
  await out.getByRole("button", { name: /Changes only/ }).click();
  await expect(out).not.toContainText("localhost");
  await expect(out).toContainText("8080");
  await out.getByRole("button", { name: "Patch", exact: true }).click();
  const patch = await save(page);
  expect(patch.name).toMatch(/\.patch$/);
  expect(patch.text).toContain(
    "--- a/config.js\n+++ b/config.js\n@@ -1,3 +1,3 @@"
  );
  expect(patch.text).toContain(
    "-const debug = false;\n\\ No newline at end of file\n+const debug = true;\n\\ No newline at end of file\n"
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});

test("split lines remain aligned after a long wrapped insertion and a deletion", async ({
  page,
}) => {
  await page.goto("/en/tools/git/git-diff-viewer");
  for (const [side, text] of [
    ["original", "start\nanchor\ndeleted\nend"],
    ["modified", "start\n" + "wrapped ".repeat(30) + "\nanchor\nend"],
  ] as const) {
    const panel = page.locator("#dual-panel-" + side);
    await expect(panel.locator(".monaco-editor")).toBeVisible();
    await uploadText(panel, text);
  }
  const out = page.locator("#panel-output");
  await expect(out.getByRole("button", { name: "Split" })).toHaveAttribute(
    "aria-pressed",
    "true"
  );
  const anchors = out.locator("pre").filter({ hasText: "anchor" });
  await expect(anchors).toHaveCount(2);
  const y = await anchors.evaluateAll((nodes) =>
    nodes.map((node) => node.getBoundingClientRect().y)
  );
  expect(y[0]).toBeCloseTo(y[1]!, 0);
  await out.getByRole("button", { name: "Unified" }).click();
  await expect(anchors).toHaveCount(1);
  await out.getByRole("button", { name: /Changes only/ }).click();
  await expect(anchors).toHaveCount(0);
  await expect(out).toContainText("deleted");
});

test("schema changes offer a separate SQL draft and full JSON report", async ({
  page,
}) => {
  await sample(page, "sql/schema-diff");
  const out = page.locator("#panel-output");
  await expect(out.getByRole("listitem")).toContainText("users.email");
  await out.getByRole("button", { name: "SQL draft" }).click();
  await expect(out).toContainText("Review the SQL before use");
  const draft = await save(page);
  expect(draft.name).toBe("migration-draft.sql");
  expect(draft.text).toContain("ALTER TABLE users ADD COLUMN email");
  await out.getByRole("button", { name: "Report", exact: true }).click();
  const report = await save(page);
  expect(report.name).toMatch(/\.json$/);
  expect(JSON.parse(report.text)).toMatchObject({
    migrationSql: draft.text,
    identical: false,
  });
});

test("OpenAPI change paths are copyable and each similarity score is labelled", async ({
  page,
  context,
}) => {
  await enableTextClipboard(context);
  await sample(page, "api/openapi-diff");
  const out = page.locator("#panel-output");
  await expect(out.getByRole("listitem")).toHaveCount(3);
  await out.getByRole("button", { name: "Copy $.info.version" }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("$.info.version");
  await sample(page, "text/similarity-score");
  await expect(out.getByRole("meter")).toHaveCount(4);
  await expect(out.getByRole("meter", { name: "Jaccard" })).toHaveAttribute(
    "aria-valuenow",
    "60"
  );
  await expect(out).toContainText("70.86%");
});
