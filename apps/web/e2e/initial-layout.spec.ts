import { expect, test, type Page } from "./browser-test";
import { inputEditor } from "./input-editor";

type Box = Pick<DOMRect, "left" | "right" | "top" | "bottom">;
async function positions(page: Page): Promise<{ input: Box; output: Box }> {
  return page.evaluate(() => {
    const bounds = (id: string): Box => {
      const el = document.getElementById(id);
      if (!el) throw new Error("Missing " + id);
      const { left, right, top, bottom } = el.getBoundingClientRect();
      return { left, right, top, bottom };
    };
    return { input: bounds("panel-input"), output: bounds("panel-output") };
  });
}

test.describe("the initial HTML", () => {
  test.use({ javaScriptEnabled: false });

  for (const width of [390, 1366]) {
    const desktop = width >= 768;
    test(
      "renders the intended editor layout at " +
        width +
        "px before scripts arrive",
      async ({ page }) => {
        await page.setViewportSize({ width, height: 850 });
        for (const tool of [
          "json/formatter",
          "identifiers/uuid-v4-generator",
          "json/sort-keys",
        ]) {
          await page.goto("/en/tools/" + tool);
          const { input, output } = await positions(page);
          const grip = page.getByRole("separator", { name: "Resize panels" });
          if (desktop) {
            expect(output.left).toBeGreaterThan(input.right);
            expect(output.top).toBe(input.top);
            await expect(grip).toBeVisible();
          } else {
            expect(output.top).toBeGreaterThan(input.bottom);
            expect(output.left).toBe(input.left);
            await expect(grip).toHaveCount(0);
          }
          if (tool === "json/sort-keys") {
            const content = page.locator(".tool-workspace .surface").first();
            if (desktop) await expect(content).toBeVisible();
            else await expect(content).toBeHidden();
          }
        }
        // Queries typed before the client has installed its change handler
        // would be silently overwritten by stored options or an example.
        await page.goto("/en/tools/json/path-query");
        await expect(page.locator("#json-path-query")).toBeDisabled();
        await expect(
          page.getByRole("button", { name: "Quick help" })
        ).toBeDisabled();
        await page.goto("/en/tools/json/diff");
        if (desktop)
          await expect(page.locator("#dual-panel-modified")).toBeVisible();
        else await expect(page.locator("#dual-panel-modified")).toBeHidden();
        await page.goto("/en/tools/math/prime-factorization");
        const tree = page.getByRole("group", { name: "Factor tree" });
        await expect(tree).toBeVisible();
        await expect(
          tree.getByRole("button", { name: "Highlight prime 2" })
        ).toHaveCount(3);
        await expect(tree.getByRole("button").first()).toBeDisabled();
        if (desktop) await expect(page.locator("#prime-steps")).toBeVisible();
        else await expect(page.locator("#prime-steps")).toBeHidden();
      }
    );
  }
});

test("the split survives reload, rotation, and a visit to another tool", async ({
  page,
}) => {
  const path = "/en/tools/json/formatter";
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.setViewportSize({ width: 1366, height: 860 });
  const grip = page.getByRole("separator", { name: "Resize panels" });
  await page.goto(path);
  await expect(inputEditor(page)).toBeVisible();
  const setting = "utils.live:panel-split:json/formatter:horizontal";
  const stored = (): Promise<string | null> =>
    page.evaluate((key) => localStorage.getItem(key), setting);
  expect(await stored()).toBeNull();
  await grip.press("Shift+ArrowRight");
  await expect(grip).toHaveAttribute("aria-valuenow", "60");
  await expect.poll(stored).toBe("0.6");
  const wide = await positions(page);
  expect(wide.input.right - wide.input.left).toBeGreaterThan(
    wide.output.right - wide.output.left
  );
  await page.reload();
  await expect(inputEditor(page)).toBeVisible();
  await expect(grip).toHaveAttribute("aria-valuenow", "60");
  expect((await positions(page)).input.right).toBeCloseTo(wide.input.right, 0);
  await page.setViewportSize({ width: 390, height: 850 });
  await expect(grip).toHaveCount(0);
  const small = await positions(page);
  expect(small.output.top).toBeGreaterThan(small.input.bottom);
  expect(await stored()).toBe("0.6");
  await page.setViewportSize({ width: 1366, height: 860 });
  await page.goto("/en/tools/json/minify");
  await expect(inputEditor(page)).toBeVisible();
  await expect(grip).toHaveAttribute("aria-valuenow", "50");
  await page.goto(path);
  await expect(grip).toHaveAttribute("aria-valuenow", "60");
  expect(errors).toEqual([]);
});
