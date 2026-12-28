import { expect, test } from "@playwright/test";
import { inputEditor } from "./input-editor";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    navigator.sendBeacon = () => true;
  });
});

test("a same-origin editor offers a working example and preferences across tools", async ({
  page,
}) => {
  const dependencies = new Set<string>();
  page.on("request", (request) => {
    const url = new URL(request.url());
    if (url.pathname.includes("monaco") || url.hostname === "cdn.jsdelivr.net")
      dependencies.add(url.origin);
  });
  await page.setViewportSize({ width: 1366, height: 850 });
  await page.goto("/en/tools/json/formatter");
  const editor = inputEditor(page);
  const output = page.locator("#panel-output");
  await expect(editor).toBeVisible();
  await expect(output.getByText("Example input")).toBeVisible();
  await expect(output.getByRole("button", { name: "Download" })).toHaveCount(0);
  await output.getByRole("button", { name: "Try example" }).click();
  await expect(output.locator(".view-lines")).toContainText("Alice");
  expect(Array.from(dependencies)).toEqual([new URL(page.url()).origin]);
  const expand = page.getByRole("button", {
    name: "Expand workspace",
    exact: true,
  });
  await expand.click();
  const frame = page.getByRole("dialog", {
    name: "Expand workspace",
    exact: true,
  });
  await expect(frame).toBeVisible();
  await expect(page.locator("header").first()).toHaveAttribute("inert", "");
  const settings = page.getByRole("button", { name: "Editor settings" });
  await settings.click();
  await page.getByLabel("Text size").selectOption("18");
  await page.getByLabel("Wrap lines").uncheck();
  await page.getByLabel("Line numbers").uncheck();
  await page.keyboard.press("Escape");
  await expect(frame).toBeVisible();
  await expect(editor.locator(".line-numbers")).toHaveCount(0);
  await expect(output.locator(".view-lines")).toHaveCSS("font-size", "18px");
  await page.getByRole("button", { name: "Exit expanded workspace" }).click();
  await expect(expand).toBeFocused();
  await expect(output.locator(".view-lines")).toContainText("Alice");
  await page.getByRole("button", { name: "Find in editor" }).click();
  await expect(editor.locator(".find-widget")).toBeVisible();
  await page.keyboard.press("Escape");
  await expand.click();
  await editor.locator(".view-lines").click();
  await page.keyboard.press("Escape");
  await expect(expand).toBeFocused();
  await page.goto("/en/tools/sql/formatter");
  await expect(editor.locator(".view-lines")).toHaveCSS("font-size", "18px");
  await settings.click();
  await expect(page.getByLabel("Wrap lines")).not.toBeChecked();
  await expect(page.getByLabel("Line numbers")).not.toBeChecked();
  expect(
    await page.evaluate(() => localStorage.getItem("utils.live:editor-display"))
  ).not.toContain("Alice");
});

test("the split grip tracks the pointer and supports reset and keyboard resizing", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 820 });
  await page.goto("/en/tools/json/formatter");
  const grip = page.getByRole("separator", { name: "Resize panels" });
  await expect(inputEditor(page)).toBeVisible();
  const bounds = await grip.boundingBox();
  if (!bounds) throw new Error("missing grip");
  await page.mouse.move(
    bounds.x + bounds.width / 2,
    bounds.y + bounds.height / 2
  );
  await page.mouse.down();
  await page.mouse.move(bounds.x + 123, bounds.y + bounds.height / 2, {
    steps: 5,
  });
  await page.mouse.up();
  expect(Number(await grip.getAttribute("aria-valuenow"))).toBeCloseTo(60, 0);
  await grip.dblclick();
  await expect(grip).toHaveAttribute("aria-valuenow", "50");
  await grip.press("End");
  await expect(grip).toHaveAttribute("aria-valuenow", "80");
  await grip.press("Enter");
  await expect(grip).toHaveAttribute("aria-valuenow", "50");
});

test("a failed editor download leaves editable text, live output and a real download", async ({
  page,
}) => {
  await page.route("**/monaco/**/vs/loader.js", (route) => route.abort());
  await page.goto("/en/tools/json/formatter");
  const simple = page.locator("#panel-input textarea:not([readonly])");
  await simple.fill('{"fallback":42}');
  const result = page.locator("#panel-output textarea[readonly]");
  await expect(result).toHaveValue('{\n  "fallback": 42\n}');
  await expect(simple).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(simple).not.toBeFocused();
  const saving = page.waitForEvent("download");
  await page
    .locator("#panel-output")
    .getByRole("button", { name: "Download" })
    .click();
  expect((await saving).suggestedFilename()).toMatch(/\.json$/);
});

test("paste is explicit, recovers on denial and does not overwrite newer work", async ({
  page,
}) => {
  await page.addInitScript(() => {
    let count = 0;
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        async readText(): Promise<string> {
          count++;
          if (count === 1) throw new Error("denied");
          if (count === 2)
            return new Promise<string>((resolve) =>
              window.addEventListener(
                "late-paste",
                () => resolve('{"late":1}'),
                { once: true }
              )
            );
          return '{"pasted":true}';
        },
      },
    });
  });
  await page.goto("/en/tools/json/formatter");
  const paste = page.getByRole("button", { name: "Paste", exact: true });
  const editor = inputEditor(page).locator(".view-lines");
  await expect(editor).toBeVisible();
  await paste.click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Clipboard unavailable" })
  ).toBeVisible();
  await paste.click();
  await editor.click();
  await page.keyboard.insertText('{"typed":1}');
  await page.evaluate(() => window.dispatchEvent(new Event("late-paste")));
  await expect(page.locator("#panel-output .view-lines")).toContainText(
    "typed"
  );
  await expect(editor).not.toContainText("late");
  await page.getByRole("button", { name: "Clear input" }).click();
  await paste.click();
  await expect(page.locator("#panel-output .view-lines")).toContainText(
    "pasted"
  );
});

test("on a small phone the editor settings work in full screen and editing stays inline by default", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 788 });
  await page.goto("/en/tools/json/formatter");
  const input = page.locator("#panel-input");
  const output = page.locator("#panel-output");
  await expect(inputEditor(page)).toBeVisible();
  const start = output.getByRole("button", { name: "Try example" });
  await expect(start).toBeInViewport({ ratio: 0.98 });
  await start.click();
  await expect(output.locator(".view-lines")).toContainText("Alice");
  await input.getByRole("button", { name: "Edit full screen" }).click();
  const full = page.getByRole("dialog", { name: "Input", exact: true });
  await full.getByRole("button", { name: "Editor settings" }).click();
  const size = page.getByLabel("Text size");
  await size.selectOption("20");
  await page.keyboard.press("Escape");
  await expect(full).toBeVisible();
  await expect(full.locator(".view-lines")).toHaveCSS("font-size", "20px");
  await full.getByRole("button", { name: /Done/ }).click();
  await expect(inputEditor(page).locator(".view-lines")).toContainText("Alice");
  await expect(output).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});
