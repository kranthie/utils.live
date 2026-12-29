import { readFile } from "node:fs/promises";
import { test, expect } from "./browser-test";
import { enableTextClipboard } from "./clipboard";
import { inputEditor } from "./input-editor";

function documentText(): { input: string; output: string } {
  const records = Array.from({ length: 1200 }, (_, n) => ({
    id: n,
    label: "row 🧑‍💻 " + n,
    ready: n % 2 === 0,
  }));
  return {
    input: JSON.stringify(records),
    output: JSON.stringify(records, null, 2),
  };
}

test("large results avoid a second full-size text control and retain every byte", async ({
  page,
}) => {
  const { input, output } = documentText();
  await page.goto("/en/tools/json/formatter");
  await expect(inputEditor(page)).toBeVisible();
  const panel = page.locator("#panel-output");
  await panel.evaluate((node) => {
    const observer = new MutationObserver((events) => {
      for (const event of events)
        for (const added of event.addedNodes) {
          if (!(added instanceof Element)) continue;
          const fields = added.matches("textarea")
            ? [added]
            : added.querySelectorAll("textarea");
          for (const field of fields)
            if (
              field instanceof HTMLTextAreaElement &&
              field.readOnly &&
              field.value.length > 40000
            )
              node.dataset.excessive = "true";
        }
    });
    observer.observe(node, { childList: true, subtree: true });
  });
  await page
    .locator("#panel-input input[type=file]")
    .first()
    .setInputFiles({
      name: "records.json",
      mimeType: "application/json",
      buffer: Buffer.from(input),
    });
  await expect(panel.locator(".monaco-editor .view-lines")).toContainText(
    "row"
  );
  await expect(panel).not.toHaveAttribute("data-excessive", "true");
  const saving = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Download", exact: true }).click();
  expect(await readFile(await (await saving).path(), "utf8")).toBe(output);
});

test("all parts remain readable and copyable on a phone with the editor blocked", async ({
  page,
  context,
}) => {
  await enableTextClipboard(context);
  await page.setViewportSize({ width: 320, height: 800 });
  await page.route("**/monaco/**/vs/loader.js*", (route) => route.abort());
  await page.goto("/en/tools/json/formatter");
  const original = page.locator("#panel-input textarea:not([readonly])");
  const { input, output } = documentText();
  await original.fill(input);
  const panel = page.locator("#panel-output");
  const result = panel.locator("textarea[readonly]");
  const previous = panel.getByRole("button", { name: "Previous part" });
  const next = panel.getByRole("button", { name: "Next part" });
  await expect(previous).toBeDisabled();
  const parts = [await result.inputValue()];
  while ((await next.isEnabled()) && parts.length < 10) {
    await next.click();
    await expect(result).toHaveAccessibleName(
      new RegExp("^Part " + (parts.length + 1) + " of")
    );
    parts.push(await result.inputValue());
  }
  expect(parts.length).toBeGreaterThan(1);
  expect(parts.join("")).toBe(output);
  await previous.click();
  await expect(result).toHaveValue(parts.at(-2)!);
  await panel.locator(".editor-copy-output").click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(output);
  const saving = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Download", exact: true }).click();
  expect(await readFile(await (await saving).path(), "utf8")).toBe(output);
  await expect(original).toHaveValue(input);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
  await original.fill('{"small":true}');
  await expect(result).toHaveValue('{\n  "small": true\n}');
  await expect(next).toHaveCount(0);
});
