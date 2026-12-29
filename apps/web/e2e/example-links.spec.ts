import { expect, test } from "./browser-test";
import { enableTextClipboard } from "./clipboard";
import { uploadText } from "./input-editor";

const path = "/en/tools/json/path-query";
const second = "#example-array-element";
const first = "#example-nested-property";
const published = "https://utils.live" + path + second;
const linkName = "Copy link to Array Element";

test("a public link opens the named example on mobile and waits for Load Example", async ({
  page,
  context,
}) => {
  await enableTextClipboard(context);
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto(path + "?ref=private" + second);
  const tab = page.getByRole("tab", { name: "Array Element" });
  const panel = page.getByRole("tabpanel", { name: "Array Element" });
  await expect(tab).toHaveAttribute("aria-selected", "true");
  await expect(tab).toBeInViewport();
  const back = page.getByRole("link", {
    name: "Back to tool · JSON Path Query",
  });
  await expect(back).toBeInViewport();
  await expect
    .poll(() => back.evaluate((node) => node.getBoundingClientRect().top))
    .toBeGreaterThanOrEqual(55);
  await expect(panel.locator("pre").first()).toContainText("Gadget");
  await expect(page.locator("#panel-input")).not.toContainText("Gadget");
  const copyLink = panel.getByRole("button", { name: linkName });
  await copyLink.click();
  await expect(panel.getByRole("status")).toHaveText("Copied!");
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe(published);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
  await panel.getByRole("button", { name: "Load Example" }).click();
  await expect(page.locator("#json-path-query")).toHaveValue("items[1]");
  await expect(page.locator("#panel-output")).toContainText("Gadget");
});

test("fragment navigation keeps the draft intact and shares only the current public example", async ({
  page,
  context,
}) => {
  await enableTextClipboard(context);
  await page.goto(path + "?ref=private#examples");
  const panel = page.locator("#panel-input");
  await expect(page.locator("#json-path-query")).toBeVisible();
  await uploadText(panel, '{"private":"unsaved"}');
  await expect(panel).toContainText("unsaved");
  const tab = page.getByRole("tab", { name: "Array Element" });
  await page.evaluate((hash) => (location.hash = hash), first);
  await page.evaluate((hash) => (location.hash = hash), second);
  await expect(tab).toHaveAttribute("aria-selected", "true");
  await page.goBack();
  await expect(tab).toHaveAttribute("aria-selected", "false");
  await page.goForward();
  await expect(tab).toHaveAttribute("aria-selected", "true");
  await expect(panel).toContainText("unsaved");
  await tab.press("ArrowLeft");
  await page
    .getByRole("button", { name: "Copy link to Nested Property" })
    .click();
  await expect
    .poll(() => page.evaluate(() => navigator.clipboard.readText()))
    .toBe("https://utils.live" + path + first);
  await page.getByRole("button", { name: "Load Example", exact: true }).click();
  await page.getByRole("button", { name: "Keep editing" }).click();
  await expect(panel).toContainText("unsaved");
});

test("a denied clipboard offers a selectable public link and reports failed snippet copies", async ({
  page,
  context,
}) => {
  await context.addInitScript(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: {
        writeText: () =>
          Promise.reject(new DOMException("blocked", "NotAllowedError")),
      },
    });
  });
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto(path + "?ref=private" + second);
  const demo = page.getByRole("tabpanel", { name: "Array Element" });
  await demo.getByRole("button", { name: linkName }).click();
  const manual = demo.getByRole("textbox", {
    name: "Copy this example link manually",
  });
  await expect(manual).toHaveValue(published);
  await expect(manual).toBeFocused();
  expect(
    await manual.evaluate((input: HTMLInputElement) => [
      input.selectionStart,
      input.selectionEnd,
    ])
  ).toEqual([0, published.length]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
  const source = demo
    .getByRole("button", { name: "Copy to clipboard", exact: true })
    .first();
  await source.click();
  await expect(
    page.getByText("Couldn’t copy. Select and copy the text manually.", {
      exact: true,
    })
  ).toBeVisible();
  await expect(source).toBeEnabled();
  await page.evaluate(() => {
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: () => Promise.resolve() },
    });
  });
  await source.click();
  await expect(demo.getByRole("button", { name: "Copied!" })).toBeVisible();
  await demo.getByRole("button", { name: linkName }).click();
  await expect(manual).toHaveCount(0);
});
