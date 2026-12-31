import { test, expect, type Page } from "./browser-test";
import { inputEditor, selectEditorText } from "./input-editor";

async function checkLocal(page: Page, marker: string): Promise<void> {
  const sources = await page.evaluate(
    (needle) => ({
      address: location.href.includes(needle),
      navigation: JSON.stringify(history.state)?.includes(needle),
      session: JSON.stringify(sessionStorage).includes(needle),
      local: JSON.stringify(localStorage).includes(needle),
    }),
    marker
  );
  expect(sources).toEqual({
    address: false,
    navigation: false,
    session: false,
    local: false,
  });
}

test("explicit JSON steps restore edits and query options with Back and Forward in the same tab", async ({
  page,
}) => {
  const privateValue = "local_sample_824206";
  const editor = inputEditor(page).locator(".view-lines");
  await page.goto("/en/tools/json/formatter");
  await editor.click();
  await page.keyboard.insertText(
    JSON.stringify({ items: [{ id: privateValue }] })
  );
  await page.getByRole("button", { name: "Query this JSON" }).click();
  await expect(page).toHaveURL(/json\/path-query$/);
  await expect(editor).toContainText(privateValue);
  const query = page.getByRole("textbox", { name: "Query path", exact: true });
  await query.fill("items[0].id");
  await expect(page.locator("#panel-output .view-lines")).toContainText(
    privateValue
  );
  await checkLocal(page, privateValue);
  await checkLocal(page, "items[0].id");
  await page.goBack();
  await expect(page).toHaveURL(/json\/formatter$/);
  await expect(editor).toContainText(privateValue);
  await checkLocal(page, privateValue);
  await editor.click();
  await selectEditorText(page);
  await page.keyboard.insertText('{"items":[{"id":"revised"}]}');
  await expect(page.locator("#panel-output .view-lines")).toContainText(
    "revised"
  );
  await page.goForward();
  await expect(page).toHaveURL(/json\/path-query$/);
  await expect(query).toHaveValue("items[0].id");
  await expect(page.locator("#panel-output .view-lines")).toContainText(
    privateValue
  );
  await page.goBack();
  await expect(editor).toContainText("revised");
  await expect(editor).not.toContainText(privateValue);
  await page.reload();
  await expect(editor).toBeVisible();
  await expect(editor).not.toContainText("revised");
});

test("a multi-step return brings back CSV column choices and the original rows on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/en/tools/csv/to-json");
  const editor = inputEditor(page).locator(".view-lines");
  await editor.click();
  // Firefox's synthetic multiline composition can insert the first line twice.
  // Exercise a real line break and check both lines before transferring them.
  await page.keyboard.insertText("zip,sku");
  await page.keyboard.press("Enter");
  await page.keyboard.insertText("02108,456");
  await expect(editor.locator(".view-line")).toHaveText([
    "zip,sku",
    "02108,456",
  ]);
  const type = page.getByRole("combobox", { name: "Type for sku" });
  await type.selectOption("text");
  const send = page.getByRole("button", { name: "Explore this JSON" });
  await send.click();
  await expect(page).toHaveURL(/json\/tree-viewer$/);
  await page.getByRole("button", { name: "Query this JSON" }).click();
  await expect(page).toHaveURL(/json\/path-query$/);
  await expect(editor).toContainText("02108");
  await page.goBack();
  await expect(
    page.getByRole("tree", { name: "JSON structure" })
  ).toContainText("02108");
  await page.goBack();
  await expect(page).toHaveURL(/csv\/to-json$/);
  await expect(editor.locator(".view-line")).toHaveText([
    "zip,sku",
    "02108,456",
  ]);
  await expect(type).toHaveValue("text");
  await expect(page.locator("#panel-output .view-lines")).toContainText(
    '"456"'
  );
  await expect(send).toBeVisible();
  await checkLocal(page, "02108");
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    360
  );
  await page.getByRole("button", { name: "Clear input" }).click();
  await expect(send).toHaveCount(0);
  await page.goForward();
  await expect(
    page.getByRole("tree", { name: "JSON structure" })
  ).toContainText("02108");
  await page.goBack();
  await expect(editor).toBeVisible();
  await expect(editor).not.toContainText("02108");
});

test("the schema workflow restores both documents on Forward", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/en/tools/json/json-schema-generator");
  const editor = inputEditor(page).locator(".view-lines");
  await editor.click();
  await page.keyboard.insertText('{"id":"824206"}');
  await page
    .getByRole("button", { name: "Test this schema with my data" })
    .click();
  const data = page.locator("#dual-panel-original .view-lines");
  const schema = page.locator("#dual-panel-modified .view-lines");
  await expect(data).toContainText("824206");
  await expect(schema).toContainText("properties");
  await data.click();
  await selectEditorText(page);
  await page.keyboard.insertText('{"id":"revised"}');
  await expect(data).toContainText("revised");
  await page.goBack();
  await expect(editor).toContainText("824206");
  await page.goForward();
  await expect(data).toContainText("revised");
  await expect(schema).toContainText("properties");
  await checkLocal(page, "824206");
  expect(errors).toEqual([]);
});

test("a flat result restores literal keys and exact integers, then opens in the tree", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto("/en/tools/json/flatten");
  const editor = inputEditor(page).locator(".view-lines");
  await editor.click();
  await page.keyboard.insertText(
    '{"a.b":"literal","a":{"b":[9007199254740993]}}'
  );
  const restore = page.getByRole("button", { name: "Restore nested JSON" });
  await restore.click();
  await expect(page).toHaveURL(/json\/unflatten$/);
  const output = page.locator("#panel-output .view-lines");
  await expect(output).toContainText("9007199254740993");
  await expect(output).toContainText('"a.b"');
  await page.getByRole("button", { name: "Explore this JSON" }).click();
  await expect(
    page.getByRole("tree", { name: "JSON structure" })
  ).toContainText("literal");
  await checkLocal(page, "9007199254740993");
  await page.goBack();
  await expect(output).toContainText("9007199254740993");
  await page.goBack();
  await expect(restore).toBeEnabled();
  await expect(editor).toContainText("literal");
});

test("a YAML conversion can be inspected and reopened with its original text in this tab", async ({
  page,
}) => {
  await page.goto("/en/tools/yaml/to-json");
  const editor = inputEditor(page).locator(".view-lines");
  await editor.click();
  const original = 'code: "00125" # local_sample_824206';
  await page.keyboard.insertText(original);
  await page.getByRole("button", { name: "Explore this JSON" }).click();
  await expect(
    page.getByRole("tree", { name: "JSON structure" })
  ).toContainText("00125");
  await checkLocal(page, "local_sample_824206");
  await page.goBack();
  await expect(editor).toContainText("local_sample_824206");
  await checkLocal(page, "local_sample_824206");
});

test("the XML handoff blocks discarded text and keeps padded identifiers after correction", async ({
  page,
}) => {
  await page.goto("/en/tools/xml/to-json");
  const editor = inputEditor(page).locator(".view-lines");
  const output = page.locator("#panel-output");
  const explore = page.getByRole("button", { name: "Explore this JSON" });
  await editor.click();
  await page.keyboard.insertText("<invoice/> trailing");
  await expect(output).toContainText(/outside the root/i);
  await expect(explore).toHaveCount(0);
  await editor.click();
  await selectEditorText(page);
  await page.keyboard.insertText("<invoice><code>00001</code></invoice>");
  await expect(output).toContainText('"00001"');
  await explore.click();
  await expect(
    page.getByRole("tree", { name: "JSON structure" })
  ).toContainText("00001");
  await page.goBack();
  await expect(editor).toContainText("00001");
});

test("YAML refuses to round a numeric identifier before exporting JSON", async ({
  page,
}) => {
  await page.goto("/en/tools/yaml/to-json");
  const editor = inputEditor(page).locator(".view-lines");
  const output = page.locator("#panel-output");
  await editor.click();
  await page.keyboard.insertText("id: 9007199254740993");
  await expect(output).toContainText("Quote the number");
  await expect(
    output.getByRole("button", { name: "Download", exact: true })
  ).toHaveCount(0);
  await editor.click();
  await selectEditorText(page);
  await page.keyboard.insertText('id: "9007199254740993"');
  await expect(output).toContainText('"9007199254740993"');
  await page.getByRole("button", { name: "Explore this JSON" }).click();
  await expect(
    page.getByRole("tree", { name: "JSON structure" })
  ).toContainText("9007199254740993");
  await checkLocal(page, "9007199254740993");
});
