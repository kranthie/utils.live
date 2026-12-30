import { readFile } from "node:fs/promises";
import { expect, test } from "./browser-test";
import { inputEditor } from "./input-editor";

const path = "/en/tools/json/path-query";

test("quick help can reveal a second public example on mobile without editing the draft", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 710 });
  await page.goto(path + "?ref=private");
  const editor = inputEditor(page).locator(".view-lines");
  await editor.click();
  await page.keyboard.insertText('{"secret":"unsaved"}');
  const query = page.locator("#json-path-query");
  await query.fill("secret");
  const trigger = page.getByRole("button", { name: "Quick help" });
  await trigger.click();
  const dialog = page.getByRole("dialog", {
    name: /Quick help.*JSON Path Query/,
  });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "Dismiss" })).toBeFocused();
  await expect(
    dialog.getByRole("link", { name: "Documentation" })
  ).toHaveAttribute("href", "#documentation");
  expect(
    await dialog.evaluate((node) => node.scrollWidth - node.clientWidth)
  ).toBe(0);
  const sizes = await dialog
    .locator("a, button")
    .evaluateAll((links) => links.map((e) => e.getBoundingClientRect().height));
  expect(Math.min(...sizes)).toBeGreaterThanOrEqual(44);
  await page.keyboard.press("Escape");
  await expect(trigger).toBeFocused();
  await trigger.click();
  await dialog.getByRole("link", { name: "View example" }).nth(1).click();
  await expect(dialog).not.toBeVisible();
  const example = page.getByRole("tabpanel", { name: "Array Element" });
  await expect(example).toBeInViewport();
  await expect(editor).toContainText("unsaved");
  await expect(query).toHaveValue("secret");

  // Changing a tab does not change the URL. Open the same link again.
  await page.getByRole("tab", { name: "Nested Property" }).click();
  await trigger.click();
  await dialog.getByRole("link", { name: "View example" }).nth(1).click();
  await expect(example).toBeInViewport();
  const download = page.waitForEvent("download");
  await example.getByRole("button", { name: "Save JSON fixture" }).click();
  const saved = await download;
  expect(saved.suggestedFilename()).toBe(
    "json-path-query-example-array-element.json"
  );
  const data = await readFile(await saved.path(), "utf8");
  expect(data).not.toMatch(/private|secret|unsaved/);
  const fixture = JSON.parse(data) as {
    url: string;
    options: unknown;
    input: string;
    expectedOutput: string;
  };
  expect(fixture.url).toBe(
    "https://utils.live" + path + "#example-array-element"
  );
  expect(fixture.options).toEqual({ query: "items[1]" });
  expect((JSON.parse(fixture.input) as { items: unknown[] }).items[1]).toEqual(
    JSON.parse(fixture.expectedOutput)
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});

test("loading from quick help uses the replacement guard and the chosen example's options", async ({
  page,
}) => {
  await page.goto(path);
  const query = page.locator("#json-path-query");
  await query.fill("edited");
  const trigger = page.getByRole("button", { name: "Quick help" });
  const quick = page.getByRole("dialog", { name: /Quick help/ });
  const ask = page.getByRole("dialog", { name: "Replace current input?" });
  for (const action of ["Keep editing", "Load Example"]) {
    await trigger.click();
    await quick.getByRole("button", { name: "Load Example" }).nth(1).click();
    await expect(quick).not.toBeVisible();
    await expect(query).toHaveValue("edited");
    await ask.getByRole("button", { name: action }).click();
  }
  await expect(query).toHaveValue("items[1]");
  await expect(page.locator("#panel-output")).toContainText("Gadget");
});

test("a quick reference links to worked answers and can return focus to a custom tool", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 720 });
  await page.goto("/en/tools/math/prime-checker");
  await page.getByRole("button", { name: "Quick help" }).click();
  const dialog = page.getByRole("dialog", { name: /Quick help/ });
  await expect(dialog).toContainText("97");
  await dialog.getByRole("link", { name: "Documentation" }).click();
  await expect(page.locator("#documentation")).toBeInViewport();
  await page
    .locator('section[aria-labelledby="documentation"] a[href="#workspace"]')
    .click();
  await expect(page.locator("#workspace")).toBeInViewport();
});
