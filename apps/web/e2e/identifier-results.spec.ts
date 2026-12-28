import { enableTextClipboard } from "./clipboard";
import { expect, test, type Page } from "./browser-test";
import { readFile } from "node:fs/promises";

async function file(page: Page, suffix: string): Promise<string> {
  const saved = page.waitForEvent("download");
  await page
    .locator("#panel-output")
    .getByRole("button", { name: "Download", exact: true })
    .click();
  const download = await saved;
  expect(download.suggestedFilename().endsWith(suffix)).toBe(true);
  return readFile(await download.path(), "utf8");
}

test("individual copy, text, and JSON preserve the same UUID batch", async ({
  page,
  context,
}) => {
  await enableTextClipboard(context);
  await page.setViewportSize({ width: 375, height: 810 });
  await page.goto("/en/tools/identifiers/uuid-v4-generator");
  const out = page.locator("#panel-output");
  await page.getByRole("button", { name: "Generate", exact: true }).click();
  const ids = out.getByRole("listitem").locator("code");
  await expect(ids).toHaveCount(1);
  const first = await ids.innerText();
  expect(first).toMatch(/^[a-f0-9-]{36}$/);
  expect(
    await ids.evaluate(
      (node) =>
        node.clientHeight <=
        Math.ceil(parseFloat(getComputedStyle(node).lineHeight))
    )
  ).toBe(true);
  await page.getByRole("spinbutton", { name: "Count" }).fill("3");
  await expect(out.getByRole("button", { name: "Download" })).toHaveCount(0);
  await out.getByRole("button", { name: "Update result" }).click();
  await expect(ids).toHaveCount(3);
  const values = await ids.allTextContents();
  await out.getByRole("button", { name: "Copy ID 2", exact: true }).click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(values[1]);
  await out.getByRole("button", { name: "Text", exact: true }).click();
  expect(await file(page, ".txt")).toBe(values.join("\n"));
  await out.getByRole("button", { name: "JSON array", exact: true }).click();
  expect(JSON.parse(await file(page, ".json"))).toEqual(values);
  await out
    .getByRole("button", { name: "Copy to clipboard", exact: true })
    .click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(JSON.stringify(values, null, 2));
  await out.getByRole("button", { name: "List", exact: true }).click();
  await expect(ids).toHaveText(values);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    375
  );
  expect(
    await page.evaluate(
      () => JSON.stringify(localStorage) + JSON.stringify(sessionStorage)
    )
  ).not.toContain(values[0]);
});

test("page navigation never limits a bulk ID export", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 745 });
  await page.goto("/en/tools/identifiers/bulk-id-generator");
  const out = page.locator("#panel-output");
  await expect(page.getByRole("spinbutton", { name: "Length" })).toHaveCount(0);
  await page.getByRole("spinbutton", { name: "Count" }).fill("53");
  await page.getByRole("combobox", { name: "Separator" }).click();
  await page.getByRole("option", { name: "comma", exact: true }).click();
  await out.getByRole("button", { name: "Update result" }).click();
  await expect(out.getByRole("listitem")).toHaveCount(25);
  const all = (await file(page, ".txt")).split(", ");
  for (const value of all) expect(value).toMatch(/^[a-f0-9-]{36}$/);
  expect(all).toHaveLength(53);
  const next = out.getByRole("button", { name: "Next", exact: true });
  await next.click();
  await next.click();
  await expect(next).toBeDisabled();
  await expect(out.getByRole("listitem").locator("code")).toHaveText(
    all.slice(50)
  );
  await out.getByRole("button", { name: "JSON array" }).click();
  expect(JSON.parse(await file(page, ".json"))).toEqual(all);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});

test("the result area re-runs the current fields without replacing them with a sample", async ({
  page,
}) => {
  await page.goto("/en/tools/code/prettier-config-generator");
  await page.getByRole("button", { name: "Load sample data" }).click();
  const out = page.locator("#panel-output");
  await expect(out.locator(".output-status-success")).toBeVisible();
  await page.getByRole("spinbutton", { name: "Print Width" }).fill("127");
  await expect(out.getByRole("button", { name: "Download" })).toHaveCount(0);
  await out.getByRole("button", { name: "Update result" }).click();
  expect(JSON.parse(await file(page, ".json"))).toMatchObject({
    printWidth: 127,
  });
});

test("changing ID types keeps custom settings available only where they apply", async ({
  page,
}) => {
  await page.goto("/en/tools/identifiers/bulk-id-generator");
  const length = page.getByRole("spinbutton", { name: "Length" });
  const type = page.getByRole("combobox", { name: "Type", exact: true });
  await expect(length).toHaveCount(0);
  for (const [idx, name] of ["numeric", "uuid-v7", "numeric"].entries()) {
    await type.click();
    await page.getByRole("option", { name, exact: true }).click();
    if (name === "numeric") {
      await expect(length).toBeVisible();
      if (idx === 0) await length.fill("23");
    } else await expect(length).toHaveCount(0);
  }
  await expect(length).toHaveValue("23");
  const out = page.locator("#panel-output");
  await out.getByRole("button", { name: "Update result" }).click();
  await out.getByRole("button", { name: "JSON array" }).click();
  const values = JSON.parse(await file(page, ".json")) as unknown[];
  expect(values.length).toBe(10);
  for (const value of values) expect(value).toMatch(/^[0-9]{23}$/);
  await page.goto("/en/tools/identifiers/uuid-v5-generator");
  const namespace = page.getByRole("combobox", {
    name: "Namespace",
    exact: true,
  });
  const custom = page.getByRole("textbox", { name: "Custom Namespace" });
  await expect(custom).toHaveCount(0);
  await namespace.click();
  await page.getByRole("option", { name: "custom", exact: true }).click();
  await expect(custom).toBeVisible();
});
