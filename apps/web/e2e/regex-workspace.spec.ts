import { expect, test } from "@playwright/test";
import { inputEditor } from "./input-editor";

const route = "/en/tools/regex/regex-tester";

test("regex workspace links highlights to numbered and named captures without changing the text report", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(route);
  const pattern = page.getByRole("textbox", { name: "Pattern", exact: true });
  const flags = page.getByRole("textbox", { name: "Flags", exact: true });
  await pattern.fill("(?<key>[A-Z]+)(?:-(\\d+))?");
  await page.getByRole("button", { name: "Ignore case (i)" }).click();
  await expect(flags).toHaveValue("gi");
  const editor = inputEditor(page).locator(".view-lines");
  await editor.click();
  await page.keyboard.insertText("id-07 X");
  const view = page.getByRole("region", { name: "Match inspector" });
  await expect(view).toContainText("Match 1 of 2");
  const first = view.getByRole("button", { name: "Match 1 at 0–5" });
  await expect(first).toHaveAttribute("aria-pressed", "true");
  await expect(
    view.getByRole("group", { name: "Group 1 · key" })
  ).toContainText('"id"');
  const secondCapture = view.getByRole("group", { name: "Group 2" });
  await expect(secondCapture).toContainText('"07"');
  await view.getByRole("button", { name: "Next match" }).press("Enter");
  await expect(secondCapture).toContainText("Unmatched");
  await expect(view).toContainText("Position 6–7");
  await first.click();
  await expect(secondCapture).toContainText('"07"');
  await page.getByRole("button", { name: "Report", exact: true }).click();
  await expect(page.locator("#panel-output .view-lines")).toContainText(
    'Match 1: "id-07" (position 0-5)'
  );
  await page.getByRole("button", { name: "Matches", exact: true }).click();
  await expect(view).toBeVisible();
  await expect(editor).toContainText("id-07 X");
  await page.getByRole("tab", { name: "Test suite" }).click();
  await expect(page.getByLabel("Suite pattern")).toHaveValue(
    "(?<key>[A-Z]+)(?:-(\\d+))?"
  );
  await expect(page.getByLabel("Suite flags")).toHaveValue("gi");
  await page.getByLabel("Test input").fill("Keep this case");
  await page.getByRole("tab", { name: "Single input" }).click();
  await pattern.fill("\\d+");
  await page.getByRole("tab", { name: "Test suite" }).click();
  await expect(page.getByLabel("Suite pattern")).toHaveValue(
    "(?<key>[A-Z]+)(?:-(\\d+))?"
  );
  await page.getByRole("button", { name: /Use pattern and flags/ }).click();
  await expect(page.getByLabel("Suite pattern")).toHaveValue("\\d+");
  await expect(page.getByLabel("Test input")).toHaveValue("Keep this case");
  expect(errors).toEqual([]);
});

test("regex workspace distinguishes zero-width matches, no matches and invalid patterns on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto(route);
  const pattern = page.getByRole("textbox", { name: "Pattern", exact: true });
  await pattern.fill("(?=(a))");
  await inputEditor(page).locator(".view-lines").click();
  await page.keyboard.insertText("aaa");
  const view = page.getByRole("region", { name: "Match inspector" });
  await expect(view).toContainText("Match 1 of 3");
  await expect(view).toContainText("Zero-width");
  await view.getByRole("button", { name: "Previous match" }).click();
  await expect(view).toContainText("Position 2–2");
  await expect(view.getByRole("group", { name: "Full match" })).toContainText(
    '""'
  );
  await expect(view.getByRole("group", { name: "Group 1" })).toContainText(
    '"a"'
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
  await pattern.fill("z+");
  await expect(page.getByText("No matches", { exact: true })).toBeVisible();
  await expect(view).toHaveCount(0);
  await pattern.fill("[");
  await expect(page.locator("#panel-output")).toContainText(
    "Invalid regex pattern"
  );
  await page.getByRole("button", { name: "Reset options to defaults" }).click();
  await expect(pattern).toHaveValue("\\w+");
  await expect(view).toContainText("Match 1 of 1");
});

test("regex workspace treats whitespace as input and clears stale results on edits", async ({
  page,
}) => {
  await page.goto(route);
  const pattern = page.getByRole("textbox", { name: "Pattern", exact: true });
  await pattern.fill("\\s");
  const editor = inputEditor(page);
  await editor.locator(".view-lines").click();
  await page.keyboard.insertText("   ");
  const results = page.getByRole("region", { name: "Match inspector" });
  await expect(results).toContainText("Match 1 of 3");
  await pattern.fill("\\s+");
  await pattern.fill("\\s{2}");
  await expect(results).toContainText("Position 0–2");
  await page.getByRole("button", { name: "Clear input", exact: true }).click();
  await expect(results).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Download", exact: true })
  ).toHaveCount(0);
});

test("regex workspace separates adjacent matches and wraps long matches on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto(route);
  await page
    .getByRole("textbox", { name: "Pattern", exact: true })
    .fill("a|b+\\r?\\nc");
  const source = "aa" + "b".repeat(70) + "\nc";
  await inputEditor(page).locator(".view-lines").click();
  await page.keyboard.insertText(source);
  const view = page.getByRole("region", { name: "Match inspector" });
  await expect(view).toContainText("Match 1 of 3");
  const matches = view.locator("[data-match]");
  await expect(matches).toHaveCount(3);
  const [first, second, long] = await matches.evaluateAll((nodes) =>
    nodes.map((node) => {
      const style = getComputedStyle(node);
      const rect = node.getBoundingClientRect();
      return {
        left: rect.left,
        right: rect.right,
        height: rect.height,
        paddingX: parseFloat(style.paddingLeft),
        paddingY: parseFloat(style.paddingTop),
        overflows: node.scrollWidth > node.clientWidth,
        text: node.textContent,
      };
    })
  );
  expect(first!.paddingX).toBeGreaterThan(0);
  expect(first!.paddingY).toBeGreaterThan(0);
  expect(first!.right).toBeLessThanOrEqual(second!.left);
  expect(long!.height).toBeGreaterThan(first!.height);
  expect(long!.overflows).toBe(false);
  // Monaco uses the platform line ending when editing an empty model.
  expect(long!.text).toMatch(/^b{70}\r?\nc$/);
  await matches.nth(1).click();
  await expect(view).toContainText("Position 1–2");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
});
