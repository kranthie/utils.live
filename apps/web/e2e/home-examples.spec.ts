import { expect, test } from "@playwright/test";

test("homepage examples open the selected tool with the keyboard", async ({
  page,
}) => {
  await page.goto("/en");
  const demo = page.getByRole("region", { name: "See it in action" });
  const chooser = demo.getByRole("combobox", { name: "Choose an example" });
  await expect(chooser).toHaveValue("json/formatter");
  const input = demo.getByRole("figure", { name: "Input" }).locator("pre");
  const output = demo.getByRole("figure", { name: "Output" }).locator("pre");
  expect(await output.textContent()).toBe(
    JSON.stringify(JSON.parse(await input.innerText()), null, 2)
  );
  await chooser.press("ArrowDown");
  await expect(chooser).toHaveValue("encoding/base64-encode");
  await expect(output).toHaveText(btoa(await input.innerText()));
  await chooser.press("Tab");
  const open = demo.getByRole("link", { name: "Open Base64 Encode" });
  await expect(open).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/en\/tools\/encoding\/base64-encode\/?$/);
});

test("homepage examples match the tool catalog and fit on a narrow screen", async ({
  page,
  request,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.emulateMedia({ colorScheme: "dark", reducedMotion: "reduce" });
  await page.goto("/en");
  const demo = page.getByRole("region", { name: "See it in action" });
  const chooser = demo.getByRole("combobox", { name: "Choose an example" });
  const catalog = await request.get("/en/search-index.json");
  const { tools } = (await catalog.json()) as {
    tools: Array<{ id: string; name: string }>;
  };
  const names = new Map(tools.map((tool) => [tool.id, tool.name]));
  const options = await chooser
    .locator("option")
    .evaluateAll((items) =>
      items.map((item) => (item as HTMLOptionElement).value)
    );
  expect(options).toHaveLength(12);
  for (const id of options) {
    await chooser.selectOption(id);
    expect(names.has(id)).toBe(true);
    await expect(
      demo.getByRole("link", { name: "Open " + names.get(id), exact: true })
    ).toHaveAttribute("href", "/en/tools/" + id);
    if (id.startsWith("diagram/")) {
      await expect(demo.locator("figure svg")).toBeVisible();
    }
    expect(
      await demo.evaluate((section) =>
        [section, ...section.querySelectorAll("pre")].every(
          (el) => el.scrollWidth <= el.clientWidth
        )
      )
    ).toBe(true);
  }
});
