import {
  expect,
  observeEvents as test,
  searchShortcut,
  primaryShortcut,
} from "./browser-test";
import { inputEditor } from "./input-editor";

test("the mobile menu opens one focused search with results that fit", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.goto("/en/tools/json/formatter");
  const header = page.getByRole("banner");
  await expect(
    header.getByRole("link", { name: "utils.live home" })
  ).toBeVisible();
  const menu = header.getByRole("button", { name: "Open menu" });
  await menu.click();
  const drawer = page.getByRole("dialog", { name: "utils.live" });
  await expect(drawer.getByRole("link", { name: "Guides" })).toHaveAttribute(
    "href",
    "/en/blog"
  );
  await drawer.getByRole("button", { name: "Search tools" }).click();
  const dialog = page.getByRole("dialog", { name: "Search tools" });
  const search = dialog.getByRole("combobox", { name: "Search tools" });
  await expect(search).toBeFocused();
  await expect(drawer).toHaveCount(0);
  const close = dialog.getByRole("button", { name: "Close" });
  await expect(close).toHaveCSS("width", "44px");
  await search.fill("next cron run");
  const first = dialog.getByRole("option").first();
  await expect(first).toContainText("Cron Next Runs");
  expect(await first.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true
  );
  await search.press("Enter");
  await expect(page).toHaveURL(/\/en\/tools\/datetime\/cron-next-runs\/?$/);
  await page.keyboard.press(await searchShortcut(page));
  await expect(
    dialog.getByRole("group", { name: "Recent" }).getByRole("option")
  ).toHaveText(["Cron Next Runs", "JSON Formatter"]);
  await expect(
    dialog.getByRole("option", { name: /JSON Formatter/ })
  ).toHaveCount(1);

  await search.press("Escape");
  await menu.click();
  await expect(drawer).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/en\/tools\/json\/formatter\/?$/);
  await expect(drawer).toHaveCount(0);
});

test("direct visits can be reopened, cleared and disabled from search", async ({
  page,
}) => {
  await page.goto("/en/tools/json/to-csv");
  const header = page.getByRole("banner");
  await expect(
    header.getByRole("link", { name: "Tools", exact: true })
  ).toHaveAttribute("aria-current", "location");
  await expect(header.getByRole("link", { name: "Guides" })).toHaveAttribute(
    "href",
    "/en/blog"
  );
  await header.getByRole("link", { name: "Tools", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Recently Used" })
  ).toBeVisible();
  await page.reload();
  await page.getByRole("link", { name: "JSON to CSV", exact: true }).click();
  await expect(page).toHaveURL(/\/en\/tools\/json\/to-csv\/?$/);
  const open = header.getByRole("button", { name: "Search tools" });
  await open.focus();
  await open.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Search tools" });
  const recent = dialog.getByRole("group", { name: "Recent" });
  await expect(recent.getByRole("option")).toHaveText(["JSON to CSV"]);
  const clear = dialog.getByRole("button", { name: "Clear recent tools" });
  await clear.press("Enter");
  await expect(recent).toHaveCount(0);
  await expect(dialog.getByRole("combobox")).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(open).toBeFocused();
  await open.press("Enter");
  const remember = dialog.getByRole("checkbox", {
    name: /Remember recent tools/,
  });
  await remember.uncheck();
  await page.goto("/en/tools/json/formatter");
  await open.click();
  await expect(remember).not.toBeChecked();
  await expect(dialog.getByRole("group", { name: "Popular" })).toBeVisible();
  await expect(recent).toHaveCount(0);
  expect(
    await page.evaluate(() => localStorage.getItem("utils.live:recent-tools"))
  ).toBeNull();
});

test("search and mobile menus keep tool shortcuts out of the editor", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  let executions = 0;
  await page.route("**/api/analytics", async (route) => {
    if (route.request().postData()?.includes("tool_execute")) executions++;
    await route.fulfill({ status: 204 });
  });
  await page.goto("/en/tools/json/formatter");
  const editor = inputEditor(page).locator(".view-lines");
  const output = page.getByRole("region", { name: "Output", exact: true });
  await editor.click();
  await page.keyboard.insertText('{"id":12345}');
  await expect(output.locator(".view-lines")).toContainText("12345");

  const header = page.getByRole("banner");
  await header.getByRole("button", { name: "Search", exact: true }).click();
  const palette = page.getByRole("dialog", { name: "Search tools" });
  const query = palette.getByRole("combobox");
  await query.fill("zz-no-such-tool");
  await expect(palette.getByText("No tools found.")).toBeVisible();
  const execute = await primaryShortcut(page, "Enter");
  await query.press(execute);
  await query.press("Alt+Shift+Backspace");
  await query.press("Escape");
  await expect(editor).toContainText("12345");

  await header.getByRole("button", { name: "Open menu" }).click();
  const drawer = page.getByRole("dialog", { name: "utils.live" });
  const menuSearch = drawer.getByRole("button", { name: "Search tools" });
  await menuSearch.press("Alt+Shift+Backspace");
  await menuSearch.press("Escape");
  await expect(editor).toContainText("12345");
  await expect(output.locator(".view-lines")).toContainText("12345");
  expect(executions).toBe(0);

  // Both shortcuts still work once focus returns to the tool.
  await output.press(execute);
  await expect.poll(() => executions).toBe(1);
  await output.press("Alt+Shift+Backspace");
  await expect(page.getByRole("button", { name: "Clear input" })).toHaveCount(
    0
  );
});
