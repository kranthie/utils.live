import { inputEditor } from "./input-editor";
import { test, expect, type Page } from "./browser-test";

import { readFile } from "node:fs/promises";

async function typeInputAndWaitForOutput(
  page: Page,
  text: string
): Promise<void> {
  const editor = inputEditor(page);
  await editor.locator(".view-lines").click();
  await page.keyboard.press("ControlOrMeta+a");
  await page.keyboard.insertText(text);
  await expect(page.locator(".output-status-success")).toBeVisible();
}

async function getOutputText(page: Page): Promise<string> {
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const path = await (await downloaded).path();
  if (!path) throw new Error("Missing output download");
  return readFile(path, "utf8");
}

// Include the editor and all first-run chunks in the optimized build's budget.
async function expectFirstRunScriptBudget(page: Page): Promise<void> {
  if (
    !process.env.PLAYWRIGHT_STATIC_EXPORT &&
    !page.url().startsWith("https://")
  )
    return;
  const decodedBytes = await page.evaluate(() => {
    const resources = performance.getEntriesByType(
      "resource"
    ) as PerformanceResourceTiming[];
    return resources.reduce((bytes, resource) => {
      const url = new URL(resource.name);
      return url.origin === location.origin &&
        url.pathname.startsWith("/_next/static/") &&
        url.pathname.endsWith(".js")
        ? bytes + resource.decodedBodySize
        : bytes;
    }, 0);
  });
  expect(decodedBytes).toBeGreaterThan(0);
  expect(decodedBytes).toBeLessThan(2_500_000);
}

test.describe("Tool Execution", () => {
  test("JSON Formatter: pretty-prints minified JSON", async ({ page }) => {
    await page.goto("/en/tools/json/formatter");

    await typeInputAndWaitForOutput(page, '{"name":"test","value":123}');

    const output = await getOutputText(page);

    // The formatted output should contain the keys on separate lines with indentation
    expect(output).toContain('"name"');
    expect(output).toContain('"test"');
    expect(output).toContain('"value"');
    expect(output).toContain("123");
    await expectFirstRunScriptBudget(page);
  });

  test("Base64 Encode: encodes text to base64", async ({ page }) => {
    await page.goto("/en/tools/encoding/base64-encode");

    await typeInputAndWaitForOutput(page, "Hello World");

    const output = await getOutputText(page);

    expect(output).toContain("SGVsbG8gV29ybGQ=");
  });

  test("Text Statistics: counts words correctly", async ({ page }) => {
    await page.goto("/en/tools/text/statistics");

    await typeInputAndWaitForOutput(
      page,
      "The quick brown fox jumps over the lazy dog"
    );

    const output = await getOutputText(page);

    // The statistics report includes a word count.
    expect(output).toContain("9");
  });

  test("URL Encode: encodes special characters", async ({ page }) => {
    await page.goto("/en/tools/encoding/url-encode");

    await typeInputAndWaitForOutput(page, "hello world & foo=bar");

    const output = await getOutputText(page);

    // URL encoding should convert spaces, ampersand, and equals sign
    expect(output).toContain("hello%20world");
    expect(output).toContain("%26");
    expect(output).toContain("%3D");
  });
});

test("structured samples retain every required field", async ({ page }) => {
  await page.goto("/en/tools/text/find-replace");
  await page.getByRole("button", { name: "Load sample data" }).click();
  expect(await getOutputText(page)).toBe(
    "The quick brown cat jumps over the lazy cat."
  );
});

test("text diff displays both sides of a comparison", async ({ page }) => {
  await page.goto("/en/tools/text/diff");
  await page.getByRole("button", { name: "Load Example" }).first().click();
  await expect(
    page.getByRole("region", { name: "Original content" })
  ).toContainText("The quick brown fox");
  await expect(
    page.getByRole("region", { name: "Modified content" })
  ).toContainText("The slow brown cat");
  await expectFirstRunScriptBudget(page);
});

test("a generator can run immediately with defaults", async ({ page }) => {
  await page.goto("/en/tools/identifiers/ksuid-generator");
  await page.getByRole("button", { name: /^Generate.*Enter$/ }).click();
  expect(await getOutputText(page)).toMatch(/^[0-9A-Za-z]{27}$/);
  await expectFirstRunScriptBudget(page);
});

test("regex tester explains anchors beside the pattern field", async ({
  page,
}) => {
  await page.goto("/en/tools/regex/regex-tester");
  const pattern = page.getByRole("textbox", { name: /^Pattern\*?$/ });
  await expect(pattern).toHaveAccessibleDescription(
    /JavaScript.*\\A.*\\Z.*\\z.*\^.*\$/
  );
  await pattern.fill("^abc$");
  await typeInputAndWaitForOutput(page, "abc");
  expect(await getOutputText(page)).toContain('Match 1: "abc" (position 0-3)');
});

test("prime number checker explains a composite and links to factorization", async ({
  page,
}) => {
  await page.goto("/en/tools/math/prime-checker");
  await expect(page).toHaveTitle(/Prime Number Checker – Is My Number Prime\?/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Prime Number Checker"
  );
  await page.getByRole("textbox", { name: "Number", exact: true }).fill("91");
  await expect(page.locator(".output-status-success")).toBeVisible();
  expect(await getOutputText(page)).toBe(
    "91 is not a prime number. 91 = 7 × 13."
  );
  await expect(
    page.getByRole("link", { name: /^Prime Factorization/ })
  ).toHaveAttribute("href", /\/tools\/math\/prime-factorization\/?$/);
});

test("JSON formatting preserves an integer ID in the downloaded result", async ({
  page,
}) => {
  await page.goto("/en/tools/json/formatter");
  await typeInputAndWaitForOutput(page, '{"id":9007199254740993}');
  expect(await getOutputText(page)).toContain("9007199254740993");
});

test("prime factorization explains the divisions and rejects partial integers", async ({
  page,
}) => {
  await page.goto("/en/tools/math/prime-factorization");
  const number = page.getByRole("textbox", { name: "Number", exact: true });
  await number.fill("84");
  await expect(
    page.getByText("4 prime factors · 3 distinct", { exact: false })
  ).toBeVisible();
  expect(await getOutputText(page)).toContain("84 ÷ 2 = 42");
  await number.fill("17.5");
  await expect(
    page.getByRole("button", { name: "Download", exact: true })
  ).toHaveCount(0);
  await expect(
    page.getByText(/Enter a whole number from 2/).first()
  ).toBeVisible();
});

test("prime checker carries the original integer to factorization", async ({
  page,
}) => {
  await page.goto("/en/tools/math/prime-checker");
  await page.getByRole("textbox", { name: "Number", exact: true }).fill("221");
  await expect(page.locator(".output-status-success")).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Factor this number" }).click();
  await expect(page).toHaveURL(/\/tools\/math\/prime-factorization\/?$/);
  await expect(
    page.getByRole("textbox", { name: "Number", exact: true })
  ).toHaveValue("221");
  await expect(page.locator(".output-status-success")).toBeVisible();
  expect(await getOutputText(page)).toContain("221 = 13 × 17");
});

test("image resizer sample downloads the actual 48 by 32 PNG", async ({
  page,
}) => {
  await page.goto("/en/tools/image/image-resizer");
  await page.getByRole("button", { name: "Load sample data" }).click();
  await expect(page.getByAltText("Output", { exact: true })).toBeVisible();
  const file = page.waitForEvent("download");
  await page.getByRole("link", { name: "Download", exact: true }).click();
  const data = await readFile(await (await file).path());
  expect(data.subarray(1, 4).toString()).toBe("PNG");
  expect([data.readUInt32BE(16), data.readUInt32BE(20)]).toEqual([48, 32]);
});

test("CSV handoff carries rows and preserves leading zeroes", async ({
  page,
}) => {
  await page.goto("/en/tools/csv/viewer");
  await expect(inputEditor(page)).toBeVisible();
  await page.locator('input[type="file"]').setInputFiles({
    name: "input.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("id,name\n001,Ada\n002,Eli"),
  });
  await page.getByRole("button", { name: "Filter these rows" }).click();
  await expect(page).toHaveURL(/\/tools\/csv\/filter\/?$/);
  await page
    .getByRole("button", { name: "Convert filtered rows to JSON" })
    .click();
  await expect(page).toHaveURL(/\/tools\/csv\/to-json\/?$/);
  await expect(page.locator(".output-status-success")).toBeVisible();
  expect(JSON.parse(await getOutputText(page))).toEqual([
    { id: "001", name: "Ada" },
    { id: "002", name: "Eli" },
  ]);
});
