import { readFile } from "node:fs/promises";
import { expect, test } from "./browser-test";

test("prime factorization explores branches and highlights repeated primes by keyboard", async ({
  page,
}) => {
  await page.goto("/en/tools/math/prime-factorization");
  const chart = page.getByRole("group", { name: "Factor tree" });
  const twos = chart.getByRole("button", {
    name: "Highlight prime 2",
    exact: true,
  });
  await expect(twos).toHaveCount(3);
  await expect(twos.first()).toBeEnabled();
  await twos.first().press("Enter");
  await expect(chart.locator('[aria-pressed="true"]')).toHaveCount(3);
  await expect(page.getByText("2 occurs 3 times in 360.")).toBeVisible();
  await chart
    .getByRole("button", { name: "Explore factors of 45" })
    .press("Space");
  await expect(chart).toBeFocused();
  await expect(twos).toHaveCount(0);
  await chart.getByRole("button", { name: "Explore factors of 9" }).click();
  await expect(
    chart.getByRole("button", { name: "Highlight prime 3" })
  ).toHaveCount(2);
  await page.getByRole("button", { name: "Full tree" }).click();
  await expect(twos).toHaveCount(3);
  const steps = page.getByRole("button", { name: "Division steps" });
  const desktop = await page.evaluate(
    () => matchMedia("(min-width: 768px)").matches
  );
  await expect(steps).toHaveAttribute("aria-expanded", String(desktop));
  if (!desktop) await steps.click();
  await expect(
    page
      .getByRole("region", { name: "Number", exact: true })
      .getByText("45 ÷ 3 = 15", { exact: true })
  ).toBeVisible();
  await steps.click();
  await page.getByRole("button", { name: "2027", exact: true }).click();
  await expect(steps).toHaveAttribute("aria-expanded", "false");
  await expect(
    page.getByText("2027 is prime.", { exact: false })
  ).toBeVisible();
  await expect(chart.getByRole("button")).toHaveCount(0);
  await page.getByRole("button", { name: "Load Example" }).first().click();
  await page
    .getByRole("dialog", { name: "Replace current input?" })
    .getByRole("button", { name: "Load Example" })
    .click();
  await expect(twos).toHaveCount(3);
});

test("prime factorization bounds a deep tree on a phone and discards stale runs", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 780 });
  await page.goto("/en/tools/math/prime-factorization");
  const field = page.getByRole("textbox", { name: "Number", exact: true });
  const chart = page.getByRole("group", { name: "Factor tree" });
  const steps = page.getByRole("button", { name: "Division steps" });
  await expect(steps).toHaveAttribute("aria-expanded", "false");
  await expect(field).toBeEditable();
  await field.selectText();
  await field.evaluate((element) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", "12\r\n34");
    const paste = new ClipboardEvent("paste", {
      bubbles: true,
      cancelable: true,
      clipboardData,
    });
    // Firefox creates a separate, empty DataTransfer for synthetic paste events.
    if (paste.clipboardData !== clipboardData)
      Object.defineProperty(paste, "clipboardData", { value: clipboardData });
    element.dispatchEvent(paste);
  });
  await expect(field).toHaveValue("12 34");
  await expect(
    page.getByText(/Enter a whole number from 2/).first()
  ).toBeVisible();
  await field.fill("4503599627370496");
  await expect(
    page.getByText("52 prime factors · 1 distinct", { exact: false })
  ).toBeVisible();
  await expect(
    chart.getByRole("button", { name: "Explore factors of 67108864" })
  ).toHaveCount(2);
  expect(await chart.evaluate((c) => c.scrollWidth <= c.clientWidth)).toBe(
    true
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
  await chart
    .getByRole("button", { name: "Explore factors of 67108864" })
    .first()
    .click();
  await page.getByRole("button", { name: "Back to 4503599627370496" }).click();
  await field.fill("9007199254740881");
  await field.press("Enter");
  await field.fill("84");
  await expect(
    chart.getByRole("button", { name: "Highlight prime 7" })
  ).toBeVisible();
  await page.getByRole("button", { name: "Clear", exact: true }).click();
  await expect(field).toHaveValue("");
  await expect(chart).toHaveCount(0);
  await expect(
    page
      .getByRole("region", { name: "Prime factors", exact: true })
      .getByRole("button", { name: "Copy to clipboard", exact: true })
  ).toHaveCount(0);
});

test("the prime checker explains the same answer it exports", async ({
  page,
}) => {
  await page.goto("/en/tools/math/prime-checker");
  const field = page.getByRole("textbox", { name: "Number", exact: true });
  await expect(field).toHaveAttribute("inputmode", "numeric");
  await field.fill("91");
  const output = page.locator("#panel-output");
  await expect(
    output.getByRole("heading", { name: "91 is composite." })
  ).toBeVisible();
  await expect(output.getByText("91 = 7 × 13")).toBeVisible();
  await expect(output.getByText("13 groups of 7 · 0 left over")).toBeVisible();
  await output
    .getByRole("button", { name: "Increase group size" })
    .press("Enter");
  await expect(output.getByText("11 groups of 8 · 3 left over")).toBeVisible();
  const saving = page.waitForEvent("download");
  await output.getByRole("button", { name: "Download", exact: true }).click();
  const path = await (await saving).path();
  if (!path) throw new Error("Missing answer");
  expect(await readFile(path, "utf8")).toBe(
    "91 is not a prime number. 91 = 7 × 13."
  );
  await output.getByRole("button", { name: "Text", exact: true }).click();
  await expect(output.locator(".view-lines")).toContainText("91 = 7 × 13.");
  await output
    .getByRole("button", { name: "Explanation", exact: true })
    .click();
  await page.getByRole("button", { name: "97", exact: true }).click();
  await expect(
    output.getByRole("heading", { name: "97 is prime." })
  ).toBeVisible();
  await expect(output.getByText("10 groups of 9 · 7 left over")).toBeVisible();
  await page.getByRole("button", { name: "Next integer" }).click();
  await expect(field).toHaveValue("98");
  await expect(output.getByText("98 = 2 × 49")).toBeVisible();
  await page.getByRole("button", { name: "Previous integer" }).click();
  await expect(field).toHaveValue("97");
  await expect(
    output.getByRole("heading", { name: "97 is prime." })
  ).toBeVisible();
});

test("the prime checker keeps signed and multiline input intact, including on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 746 });
  await page.goto("/en/tools/math/prime-checker");
  const field = page.getByRole("textbox", { name: "Number", exact: true });
  const output = page.locator("#panel-output");
  await field.fill("1");
  await expect(
    output.getByRole("heading", { name: "1 is neither prime nor composite." })
  ).toBeVisible();
  await field.fill(" +00121 ");
  await expect(output.getByText("121 = 11 × 11")).toBeVisible();
  await output.getByRole("button", { name: "Increase group size" }).click();
  await expect(output.getByText("10 groups of 12 · 1 left over")).toBeVisible();
  const input = page.locator("#panel-input");
  await input.getByRole("button", { name: "Text", exact: true }).click();
  await expect(input.locator(".view-lines")).toContainText("+00121");
  await input.getByRole("button", { name: "Number", exact: true }).click();
  await expect(field).toHaveValue(" +00121 ");
  await field.fill("9\n1");
  await expect(field).toHaveAccessibleDescription(/whole number/);
  await expect(field).toHaveValue("9\n1");
  await expect(output.getByRole("heading")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Factor this number" })
  ).toHaveCount(0);
  await field.fill("9007199254740991");
  await expect(
    output.getByRole("heading", { name: "9007199254740991 is composite." })
  ).toBeVisible();
  await expect(output.getByText("Group size")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Next integer" })
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Factor this number" })
  ).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    320
  );
  await field.fill("9007199254740992");
  await expect(field).toHaveAccessibleDescription(/between/);
  await expect(
    output.getByRole("button", { name: "Download", exact: true })
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Factor this number" })
  ).toHaveCount(0);
});
