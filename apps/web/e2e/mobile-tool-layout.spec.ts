import { readFile } from "node:fs/promises";
import { inputEditor } from "./input-editor";
import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 360, height: 844 } });

test("tool pages with long related descriptions fit the mobile viewport", async ({
  page,
}) => {
  await page.goto("/en/tools/json/formatter");
  await expect(
    page.getByRole("region", { name: "Input", exact: true })
  ).toBeVisible();
  await expect(
    page.getByRole("region", { name: "Output", exact: true })
  ).toBeVisible();
  await expect(
    page.getByRole("tablist", { name: "Editor panels" })
  ).toHaveCount(0);
  const related = page.getByRole("heading", { name: "Related Tools" });
  await related.scrollIntoViewIfNeeded();
  await expect(related).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360
  );
});

test("mobile tool workspace keeps the editor visible and options keyboard accessible", async ({
  page,
}) => {
  await page.goto("/en/tools/json/formatter");
  const indent = page.getByRole("combobox", { name: "Indent" });
  await expect(indent).toHaveValue("2");
  await expect(indent).toHaveAccessibleDescription(
    "Number of spaces for indentation"
  );
  const sort = page.getByRole("checkbox", { name: "Sort keys" });
  await expect(sort).not.toBeChecked();
  await expect(
    page.getByText("Format JSON without changing the original values.")
  ).toBeVisible();
  const editor = inputEditor(page);
  await expect(editor).toBeInViewport({ ratio: 0.6 });
  await editor.locator(".view-lines").click();
  await page.keyboard.insertText('{"z":9007199254740993,"a":true}');
  await indent.selectOption("8");
  await sort.press("Space");
  await expect(sort).toBeChecked();
  const output = page.locator("#panel-output");
  const download = output.getByRole("button", { name: "Download" });
  await expect(download).toBeVisible();
  const saving = page.waitForEvent("download");
  await download.click();
  const path = await (await saving).path();
  if (!path) throw new Error("Missing formatted download");
  expect(await readFile(path, "utf8")).toBe(
    '{\n        "a": true,\n        "z": 9007199254740993\n}'
  );
  await indent.selectOption("0");
  await expect(output.locator(".view-lines")).toHaveText(
    '{"a":true,"z":9007199254740993}'
  );
  const reset = page.getByRole("button", { name: "Reset options to defaults" });
  await reset.press("Enter");
  await expect(indent).toHaveValue("2");
  await expect(sort).not.toBeChecked();
  await expect(reset).toBeDisabled();
});

test("mobile tool workspace preserves multi-field options and reset", async ({
  page,
}) => {
  await page.goto("/en/tools/yaml/formatter");
  const options = page.getByRole("button", { name: /^Options/ });
  await expect(options).toHaveAttribute("aria-expanded", "false");
  await options.click();
  const indent = page.getByRole("slider", { name: /Indent/ });
  await expect(indent).toHaveAccessibleDescription("Indentation spaces");
  await indent.press("ArrowRight");
  await expect(indent).toHaveAttribute("aria-valuenow", "3");
  await options.click();
  await expect(options).toContainText("Modified");
  await options.click();
  await page.getByRole("button", { name: "Reset options to defaults" }).click();
  await expect(indent).toHaveAttribute("aria-valuenow", "2");
  await expect(options).not.toContainText("Modified");
});

test("mobile tool workspace keeps pattern fields and long example tabs accessible", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("/en/tools/regex/regex-tester");
  await expect(page.getByRole("textbox", { name: /^Pattern/ })).toBeVisible();
  await expect(page.locator("#panel-input .monaco-editor")).toBeVisible();
  const example = page.getByRole("tab", {
    name: /Test email extraction pattern/,
  });
  await example.click();
  await expect(example).toBeInViewport({ ratio: 1 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});

test("mobile tool workspace places generated output directly below configuration", async ({
  page,
}) => {
  // The generator shortcut must hydrate cleanly on both Apple and Ctrl keyboards.
  const pageErrors: string[] = [];
  page.on("pageerror", (error) => pageErrors.push(error.message));
  await page.goto("/en/tools/identifiers/ksuid-generator");
  const config = page.getByRole("region", { name: "Configure", exact: true });
  const output = page.getByRole("region", { name: "Output", exact: true });
  const generate = page.getByRole("button", { name: /^Generate/ });
  await expect(generate).toBeEnabled();
  await generate.click();
  await expect(output.locator(".output-status-success")).toBeVisible();
  await expect(config).toBeVisible();
  await expect(
    output.getByRole("button", { name: "Download", exact: true })
  ).toBeInViewport();
  await expect(output.getByRole("listitem").locator("code")).toHaveText(
    /^[0-9A-Za-z]{27}$/
  );
  await config.getByRole("slider", { name: /Count/ }).press("ArrowRight");
  await expect(output.locator(".editor-header button")).toHaveCount(0);
  await expect(
    output.getByRole("button", { name: "Update result" })
  ).toBeVisible();
  expect(pageErrors).toEqual([]);
  await expect(output.locator(".output-status-success")).toHaveCount(0);
});

test("mobile tool workspace keeps typing focus and exposes the last line of long results by keyboard", async ({
  context,
  page,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto("/en/tools/json/formatter");
  const editor = inputEditor(page);
  const output = page.getByRole("region", { name: "Output", exact: true });
  const rows = Array.from({ length: 80 }, (_, index) => "line-" + index);
  await editor.locator(".view-lines").click();
  // A browser paste must preserve multiline text without editor auto-indentation.
  await page.evaluate(
    (text) => navigator.clipboard.writeText(text),
    JSON.stringify(rows, null, 2)
  );
  await page.keyboard.press("ControlOrMeta+v");
  const result = output.locator(".monaco-editor");
  await expect(result).toBeVisible();
  await expect(output.locator(".editor-header")).toBeInViewport();
  expect(
    await editor.evaluate((el) => el.contains(document.activeElement))
  ).toBe(true);
  const inputBottom = await editor.evaluate(
    (el) => el.getBoundingClientRect().bottom
  );
  expect(
    await output.evaluate((el) => el.getBoundingClientRect().top)
  ).toBeGreaterThanOrEqual(inputBottom);

  const hint = page.getByText(
    /switch Tab between indentation and moving focus/
  );
  const mac = (await hint.textContent())?.includes("Control+Shift+M");
  await page.keyboard.press(mac ? "Control+Shift+m" : "Control+m");
  const inOutput = (): Promise<boolean> =>
    result.evaluate((el) => el.contains(document.activeElement));
  for (let i = 0; i < 6 && !(await inOutput()); i++) {
    await page.keyboard.press("Tab");
  }
  expect(await inOutput()).toBe(true);
  await page.keyboard.press(mac ? "Meta+ArrowDown" : "Control+End");
  await expect(result.locator(".view-lines")).toContainText("line-79");
  const last = result.locator(".view-line").last();
  await expect(last).toHaveText("]");
  await expect(last).toBeInViewport();

  const downloading = page.waitForEvent("download");
  await output.getByRole("button", { name: "Download", exact: true }).click();
  const path = await (await downloading).path();
  if (!path) throw new Error("Missing formatted result");
  expect(JSON.parse(await readFile(path, "utf8"))).toEqual(rows);
  await editor.locator(".view-lines").click();
  await page.keyboard.press("ControlOrMeta+a");
  // A single "[" surrounds a selection in Monaco, producing another
  // valid array. Replace the focused input and verify all 80 rows left it.
  await page.keyboard.insertText("invalid");
  await expect(editor.locator(".view-lines")).toHaveText("invalid");
  await expect(output.locator(".output-status-error")).toBeVisible();
  await expect(output.locator(".editor-header button")).toHaveCount(0);
});
