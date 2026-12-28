import { test, expect } from "@playwright/test";
import { inputEditor } from "./input-editor";

const scripts = "**/_next/static/chunks/*.js*";
const formatter = "/en/tools/json/formatter";
const draft = '{"field":"sample-289"}';

test("a missing tool module leaves the draft in place and opens a clean tab", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 735 });
  await page.goto(formatter + "?mode=old#context");
  const lines = inputEditor(page).locator(".view-lines");
  await expect(lines).toBeVisible();
  await expect(page.locator("#startup-notice")).toBeHidden();
  await page.route(scripts, (route) => route.abort());
  await lines.click();
  await page.keyboard.insertText(draft);
  const output = page.locator("#panel-output");
  const open = output.getByRole("link", { name: "Open fresh tab" });
  await expect(open).toBeVisible();
  await expect(output).not.toContainText("/_next");
  await expect(lines).toContainText("sample-289");
  const nextPage = page.waitForEvent("popup");
  await open.click();
  const tab = await nextPage;
  await expect(tab).toHaveURL(new URL(formatter, page.url()).href);
  await expect(inputEditor(tab)).toBeVisible();
  expect(
    await tab.evaluate(() => [!!window.opener, document.referrer])
  ).toEqual([false, ""]);
  await expect(inputEditor(tab)).not.toContainText("sample-289");
  await tab.close();
  await expect(lines).toContainText("sample-289");
  await expect(page).toHaveURL(/mode=old#context$/);
});

test("a missing view preserves the source, toolbar and subsequent edits", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(formatter);
  const lines = inputEditor(page).locator(".view-lines");
  await lines.click();
  await page.keyboard.insertText(draft);
  const output = page.locator("#panel-output");
  await expect(output.locator(".view-lines")).toContainText("sample-289");
  await page.route(scripts, (route) => route.abort());
  await output.getByRole("button", { name: "Tree", exact: true }).click();
  await expect(
    output.getByRole("link", { name: "Open fresh tab" })
  ).toBeVisible();
  await expect(output.locator("textarea[readonly]")).toHaveValue(
    JSON.stringify(JSON.parse(draft), null, 2)
  );
  await output
    .getByRole("button", { name: "Copy to clipboard", exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toContain("sample-289");
  await expect(lines).toContainText("sample-289");
  const saving = page.waitForEvent("download");
  await output.getByRole("button", { name: "Download", exact: true }).click();
  const file = await saving;
  expect(file.suggestedFilename()).toMatch(/\.json$/);
  await output.getByRole("button", { name: "Formatted", exact: true }).click();
  await lines.click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText('{"still":"editable"}');
  await expect(output.locator(".view-lines")).toContainText("editable");
});

test("a missing editor module keeps the input editable without Monaco", async ({
  page,
}) => {
  const initial = new Set<string>();
  await page.route("**" + formatter, async (route) => {
    const response = await route.fetch();
    const html = await response.text();
    for (const match of html.matchAll(/<script [^>]*src="([^"]+)"/g)) {
      initial.add(new URL(match[1]!, response.url()).pathname);
    }
    await route.fulfill({ response });
  });
  await page.route(scripts, (route) =>
    initial.has(new URL(route.request().url()).pathname)
      ? route.continue()
      : route.abort()
  );
  await page.goto(formatter);
  const workspace = page.locator("#panel-input");
  await expect(
    workspace.getByText("Using the plain text editor.")
  ).toBeVisible();
  const editor = workspace.getByRole("textbox", { name: "Input", exact: true });
  await editor.fill(draft);
  await expect(editor).toHaveValue(draft);
  await expect(
    page.locator("#panel-output").getByRole("link", { name: "Open fresh tab" })
  ).toBeVisible();
  await editor.fill("another draft");
  await expect(editor).toHaveValue("another draft");
});

test("typing an object replaces the whole document and wraps a selected value", async ({
  page,
}) => {
  await page.goto(formatter);
  const lines = inputEditor(page).locator(".view-lines");
  await lines.click();
  await page.keyboard.insertText(draft);
  const output = page.locator("#panel-output .view-lines");
  await expect(output).toContainText("sample-289");
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.type('{"n":23}');
  await expect(output).toContainText('"n": 23');
  await page.keyboard.press("End");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.press("Shift+ArrowLeft");
  await page.keyboard.type("[");
  await expect(lines).toHaveText('{"n":[23]}');
  await expect(page.locator(".output-status-success")).toBeVisible();
});

test("the static page can recover even if all initial app files fail", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 765 });
  await page.route("**/_next/static/**", (r) => r.abort());
  await page.goto(formatter + "?view=example#old");
  const notice = page.locator("#startup-notice");
  const open = notice.getByRole("link", { name: "Open fresh tab" });
  await expect(open).toBeVisible();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const destination = await open.evaluate(
    (element) => (element as HTMLAnchorElement).href
  );
  expect(new URL(destination).pathname).toBe(formatter);
  expect(new URL(destination).search).toBe("");
  expect(new URL(destination).hash).toBe("");
});
