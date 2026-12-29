import { observeEvents as test, expect, primaryShortcut } from "./browser-test";
import { enableTextClipboard } from "./clipboard";

test("usage counters omit query strings, draft data, file names and cookies on a tagged URL", async ({
  page,
  context,
}) => {
  await enableTextClipboard(context);
  await page.addInitScript(() => {
    document.cookie = "countertest=private; path=/api/analytics; SameSite=Lax";
  });
  const events: unknown[] = [];
  await page.route("**/api/analytics", async (route) => {
    const r = route.request();
    events.push({
      method: r.method(),
      data: r.postDataJSON() as unknown,
      referer: await r.headerValue("referer"),
      cookie: await r.headerValue("cookie"),
    });
    await route.fulfill({ status: 204 });
  });
  await page.goto("/en/tools/json/formatter?ref=private#examples");

  const panel = page.locator("#panel-output");
  await expect(
    page.locator("#panel-input .monaco-editor").first()
  ).toBeVisible();
  await page
    .locator("#panel-input input[type=file]")
    .first()
    .setInputFiles({
      name: "private-name.json",
      mimeType: "application/json",
      buffer: Buffer.from('{"note":"private-draft"}'),
    });
  await expect(panel).toContainText("private-draft");
  await expect.poll(() => events.length).toBe(1);
  await panel.press(await primaryShortcut(page, "Enter"));
  await expect.poll(() => events.length).toBe(2);
  await panel.locator(".editor-copy-output").first().click();
  await expect.poll(() => events.length).toBe(3);
  expect(events).toEqual(
    ["tool_view", "tool_execute", "tool_copy"].map((event) => ({
      method: "POST",
      data: { event, toolId: "json/formatter", category: "json" },
      referer: null,
      cookie: null,
    }))
  );
});

test.describe("privacy in the exported tool documentation", () => {
  test.use({ javaScriptEnabled: false });
  test("the note explains local retention and counters without leaving the tool", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto("/en/tools/json/formatter#documentation");
    const docs = page.getByRole("region", { name: "Documentation" });
    const note = docs.locator("details").filter({
      has: page.getByText("Your input is processed in this browser."),
    });
    const counters = note.getByText(/Usage counters record/);
    await expect(counters).toBeHidden();
    await note.locator("summary").press("Enter");
    await expect(counters).toBeVisible();
    await expect(counters).toContainText("omit tool inputs and search text");
    await expect(note).toContainText("up to five minutes");
    await expect(note).toContainText("turn off recent tools");
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBe(320);
    await note.locator("summary").press("Space");
    await expect(counters).toBeHidden();
  });
});
