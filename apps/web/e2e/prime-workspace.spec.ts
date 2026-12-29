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
