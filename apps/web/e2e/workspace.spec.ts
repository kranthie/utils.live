import { expect, test } from "./browser-test";
import { inputEditor } from "./input-editor";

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
  let retries = 0;
  const failures: string[] = [];
  page.on("pageerror", (error) => failures.push(error.message));
  await page.route("**/monaco/**/vs/loader.js*", (route) => {
    if (new URL(route.request().url()).search) retries++;
    return route.abort();
  });
  await page.goto("/en/tools/json/formatter");
  const simple = page.locator("#panel-input textarea:not([readonly])");
  await simple.fill('{"fallback":42}');
  const result = page.locator("#panel-output textarea[readonly]");
  await expect(result).toHaveValue('{\n  "fallback": 42\n}');
  await expect(simple).toBeFocused();
  await expect(page.getByText("Using the plain text editor.")).toBeVisible();
  expect(retries).toBe(1);
  expect(failures).toEqual([]);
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

test("one interrupted editor script recovers without stealing focus or changing a draft", async ({
  page,
}) => {
  const failures: string[] = [];
  page.on("pageerror", (error) => failures.push(error.message));
  const scripts = new Set<string>();
  let resume!: () => void;
  const held = new Promise<void>((done) => {
    resume = done;
  });
  let retries = 0;
  await page.route("**/monaco/**/vs/editor/editor.main.js*", async (route) => {
    const url = new URL(route.request().url());
    scripts.add(url.origin + url.pathname);
    if (!url.search) return route.abort();
    retries++;
    await held;
    await route.continue();
  });
  try {
    await page.goto("/en/tools/json/formatter", {
      waitUntil: "domcontentloaded",
    });
    const input = page.locator("#panel-input textarea:not([readonly])");
    const draft = '{"unsaved":"edited while reconnecting"}';
    await input.fill(draft);
    await expect.poll(() => retries).toBe(1);
    resume();
    await expect(page.locator("#panel-output .view-lines")).toContainText(
      "edited while reconnecting"
    );
    await expect(input).toBeFocused();
    await expect(input).toHaveValue(draft);
    await input.press("Tab");
    await expect(inputEditor(page).locator(".view-lines")).toHaveText(draft);
    await expect(page.getByText("Using the plain text editor.")).toHaveCount(0);
    expect(retries).toBe(1);
    expect(scripts.size).toBe(1);
    expect(new URL([...scripts][0]!).origin).toBe(new URL(page.url()).origin);
    expect(failures).toEqual([]);
  } finally {
    resume();
  }
});

test("a lost editor connection stays usable, explains the fallback and preserves the current tab", async ({
  page,
}) => {
  const failures: string[] = [];
  page.on("pageerror", (error) => failures.push(error.message));
  let retries = 0;
  await page.setViewportSize({ width: 320, height: 820 });
  await page.route("**/monaco/**/vs/editor/editor.main.js*", (route) => {
    if (new URL(route.request().url()).search) retries++;
    return route.abort();
  });
  await page.goto("/en/tools/regex/regex-tester?ref=private#examples");
  const panel = page.locator("#panel-input");
  const note = panel.getByText("Using the plain text editor.");
  await expect(note).toBeVisible();
  const open = panel.getByRole("link", { name: "Open fresh tab" });
  await expect(open).toHaveAttribute("target", "_blank");
  await expect(open).toHaveAttribute("href", "/en/tools/regex/regex-tester");
  const input = panel.locator("textarea:not([readonly])").first();
  await input.fill("unsaved");
  await expect(input).toHaveValue("unsaved");
  await page.getByRole("tab", { name: "Test suite" }).click();
  await page.getByRole("tab", { name: "Single input" }).click();
  await expect(input).toHaveValue("unsaved");
  expect(retries).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
  expect(failures).toEqual([]);
});

test("the editor bootstrap retries once for the entire workspace", async ({
  page,
}) => {
  const retries: string[] = [];
  const failures: string[] = [];
  page.on("pageerror", (error) => failures.push(error.message));
  await page.route("**/monaco/**/vs/loader.js*", (route) => {
    const url = new URL(route.request().url());
    if (!url.search) return route.abort();
    retries.push(url.search);
    return route.continue();
  });
  await page.goto("/en/tools/json/formatter");
  const editor = inputEditor(page).locator(".view-lines");
  await editor.click();
  await page.keyboard.insertText('{"ready":true}');
  await expect(
    page.locator("#panel-output .monaco-editor .view-lines")
  ).toContainText("ready");
  expect(retries).toEqual(["?retry=1"]);
  expect(failures).toEqual([]);
});

test("shared editor dependencies recover from one interrupted request each", async ({
  page,
}) => {
  const failures: string[] = [];
  page.on("pageerror", (error) => failures.push(error.message));
  const attempts = new Map<string, string[]>();
  for (const part of ["editor.api-*.js", "nls.messages-loader.js"]) {
    const urls: string[] = [];
    attempts.set(part, urls);
    await page.route("**/monaco/**/vs/" + part + "*", (route) => {
      urls.push(route.request().url());
      return urls.length === 1
        ? route.abort("connectionreset")
        : route.continue();
    });
  }
  await page.goto("/en/tools/json/formatter");
  await inputEditor(page).locator(".view-lines").click();
  await page.keyboard.insertText('{"reconnected":true}');
  await expect(
    page.locator("#panel-output .monaco-editor .view-lines")
  ).toContainText("reconnected");
  for (const [part, urls] of attempts) {
    expect(urls, part).toHaveLength(2);
    expect(urls[1]).toBe(urls[0]);
    expect(new URL(urls[0]!).origin).toBe(new URL(page.url()).origin);
  }
  expect(failures).toEqual([]);
});

test("a missing language loader explains the plain text fallback and keeps live output", async ({
  page,
}) => {
  const failures: string[] = [];
  page.on("pageerror", (error) => failures.push(error.message));
  let attempts = 0;
  await page.route("**/monaco/**/vs/nls.messages-loader.js*", (route) => {
    attempts++;
    return route.abort("connectionreset");
  });
  await page.goto("/en/tools/json/formatter");
  const input = page.locator("#panel-input textarea:not([readonly])");
  await input.fill('{"kept":42}');
  await expect(page.getByText("Using the plain text editor.")).toBeVisible();
  await expect(input).toBeFocused();
  await expect(input).toHaveValue('{"kept":42}');
  await expect(page.locator("#panel-output textarea[readonly]")).toHaveValue(
    '{\n  "kept": 42\n}'
  );
  expect(attempts).toBe(2);
  expect(failures).toEqual([]);
});
