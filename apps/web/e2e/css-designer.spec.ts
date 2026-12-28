import { readFile } from "node:fs/promises";
import { test, expect, type Page } from "./browser-test";
import { enableTextClipboard } from "./clipboard";

async function download(page: Page, extension: string): Promise<string> {
  const saving = page.waitForEvent("download");
  await page
    .locator("#panel-output")
    .getByRole("button", { name: "Download", exact: true })
    .click();
  const file = await saving;
  expect(file.suggestedFilename().endsWith(extension)).toBe(true);
  return readFile(await file.path(), "utf8");
}

async function choice(page: Page, name: string, value: string): Promise<void> {
  await page.locator("#gen-" + name).click();
  await page.getByRole("option", { name: value, exact: true }).click();
}

test("grid edits resize the live preview and produce separate, reusable CSS and HTML", async ({
  page,
  context,
}) => {
  await enableTextClipboard(context);
  await page.goto("/en/tools/css/grid-generator");
  const output = page.locator("#panel-output");
  const frame = output.locator("iframe");
  await expect(frame).toHaveAttribute("sandbox", "");
  const items = page.frameLocator("#panel-output iframe").locator(".grid-item");
  await expect(items).toHaveCount(6);
  const width = output.getByRole("slider", { name: "Width" });
  await width.fill("360");
  await expect(frame).toHaveCSS("width", "360px");
  await page.locator("#gen-columns").fill("2");
  await expect(items).toHaveCount(4);
  await expect(frame).toHaveCSS("width", "360px");
  await expect(page.locator("#gen-customColumns")).toHaveCount(0);
  await choice(page, "columnSizing", "custom");
  await page.locator("#gen-customColumns").fill("1fr 2fr");
  await expect(frame).toHaveAttribute(
    "srcdoc",
    /grid-template-columns: 1fr 2fr;/
  );
  const preview = await frame.getAttribute("srcdoc");
  const css = await download(page, ".css");
  expect(css).toContain("grid-template-columns: 1fr 2fr;");
  expect(css).not.toMatch(/<div|<!--|<style/);
  await output
    .getByRole("button", { name: "Copy markup", exact: true })
    .click();
  const markup = await page.evaluate(() => navigator.clipboard.readText());
  expect(markup).toMatch(/^<div class="grid-container">/);
  expect(markup.match(/class="grid-item"/g)).toHaveLength(4);
  await output.getByRole("button", { name: "CSS", exact: true }).click();
  await expect(output.locator(".monaco-editor")).toBeVisible();
  await output.getByRole("button", { name: "HTML", exact: true }).click();
  await expect(output.locator(".monaco-editor")).toBeVisible();
  const html = await download(page, ".html");
  expect(html).toBe(preview);
  expect(html).toContain("<!doctype html>");
  expect(html).toContain("default-src 'none'");
  expect(html).not.toContain("<script");
});

test("gradient stops preserve nested arguments and remove a stale export while invalid", async ({
  page,
}) => {
  await page.goto("/en/tools/css/gradient-generator");
  const output = page.locator("#panel-output");
  const frame = output.locator("iframe");
  const colors = page.locator("#gen-colors");
  await expect(frame).toBeVisible();
  const stops = "rgba(1, 2, 3, 0.5) 5%, #fca 64%, navy";
  await colors.fill(stops);
  await expect(page.locator(".css-stops li")).toHaveCount(3);
  await expect(frame).toHaveAttribute("srcdoc", /rgba\(1, 2, 3, 0.5\) 5%/);
  const css = await download(page, ".css");
  expect(css).toContain("background: rgba(1, 2, 3, 0.5);");
  expect(css).toContain("linear-gradient(to right, " + stops + ")");
  await choice(page, "type", "conic");
  await expect(frame).toHaveAttribute("srcdoc", /conic-gradient\(from 0deg,/);
  await page.getByRole("slider", { name: "Angle" }).fill("90");
  await expect(frame).toHaveAttribute("srcdoc", /conic-gradient\(from 90deg,/);
  await colors.fill("rgba(1, 2, 3, 0.5)");
  await expect(output.locator(".editor-error")).toBeVisible();
  await expect(frame).toHaveCount(0);
  await expect(
    output.getByRole("button", { name: "Download", exact: true })
  ).toHaveCount(0);
  await page.getByRole("button", { name: "Add stop", exact: true }).click();
  await expect(frame).toBeVisible();
  await choice(page, "type", "radial");
  await expect(frame).toHaveAttribute(
    "srcdoc",
    /radial-gradient\(circle at center,/
  );
  await page.getByRole("button", { name: "Add stop", exact: true }).click();
  await page
    .getByRole("button", { name: "Remove stop 2", exact: true })
    .click();
  await expect(page.locator(".css-stops li")).toHaveCount(2);
  await page.reload();
  await expect(page.locator("#gen-direction")).toHaveValue("circle at center");
  await expect(frame).toHaveAttribute(
    "srcdoc",
    /radial-gradient\(circle at center,/
  );
  await expect(colors).toHaveValue("#667eea, #764ba2");
});

test("a phone can link and separate corners and restore the last settings after reset", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 820 });
  await page.goto("/en/tools/css/border-radius");
  const link = page.getByRole("button", { name: "Link corners" });
  await link.click();
  await page.locator("#gen-topLeft").fill("42");
  await expect(page.locator("#gen-bottomRight")).toHaveValue("42");
  const frame = page.locator("#panel-output iframe");
  await expect(frame).toHaveAttribute("srcdoc", /border-radius: 42px;/);
  await link.click();
  await page.locator("#gen-topRight").fill("8");
  await expect(frame).toHaveAttribute(
    "srcdoc",
    /border-radius: 42px 8px 42px 42px;/
  );
  await page
    .getByRole("button", { name: "Reset to defaults", exact: true })
    .click();
  await expect(page.locator("#gen-topLeft")).toHaveValue("8");
  await page.getByRole("button", { name: "Undo", exact: true }).click();
  await expect(page.locator("#gen-topLeft")).toHaveValue("42");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});

test("shadow and flex controls update the downloaded CSS without an explicit run", async ({
  page,
}) => {
  await page.goto("/en/tools/css/box-shadow");
  const frame = page.locator("#panel-output iframe");
  await expect(frame).toBeVisible();
  await page.getByRole("slider", { name: /Offset X/ }).fill("-10");
  await page.locator("#gen-color").fill("rebeccapurple");
  await expect(frame).toHaveAttribute(
    "srcdoc",
    /box-shadow: -10px 4px 10px 0px rebeccapurple/
  );
  await page.locator("#gen-color").fill("invalid color");
  await expect(page.locator("#panel-output .editor-error")).toBeVisible();
  await page.goto("/en/tools/css/flexbox-generator");
  await expect(frame).toBeVisible();
  await page.locator("#gen-itemCount").fill("7");
  await expect(
    page.frameLocator("#panel-output iframe").locator(".flex-item")
  ).toHaveCount(7);
  const css = await download(page, ".css");
  expect(css).toContain("display: flex;");
  expect(css).not.toContain("<div");
});
