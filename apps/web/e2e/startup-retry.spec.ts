import { expect, test, type Page } from "@playwright/test";
import { inputEditor } from "./input-editor";

const path = "/en/tools/json/formatter";
const oldBuild = "b".repeat(64);
const nextBuild = "d".repeat(64);

async function stage(
  page: Page,
  mode: "ready" | "still-stale" | "same" | "wait"
): Promise<{
  counts: { documents: number; checks: number };
  resume: () => void;
}> {
  const counts = { documents: 0, checks: 0 };
  let resume!: () => void;
  const wait = new Promise<void>((resolve) => {
    resume = resolve;
  });
  // Change only the document delivered to this browser. Requests for the
  // synthetic deleted asset never leave the test.
  await page.route("**/_next/static/chunks/missing-in-deployment.js", (route) =>
    route.fulfill({ status: 404, contentType: "text/plain", body: "missing" })
  );
  await page.route(
    (url) => url.pathname === path,
    async (route) => {
      const navigation = route.request().isNavigationRequest();
      if (navigation) counts.documents++;
      else counts.checks++;
      const response = await route.fetch();
      if (navigation && counts.documents > 1 && mode !== "still-stale") {
        await route.fulfill({ response });
        return;
      }
      let html = (await response.text()).replace(
        /data-page-build="[^"]+"/,
        'data-page-build="' +
          (navigation || mode === "same" ? oldBuild : nextBuild) +
          '"'
      );
      if (navigation) {
        html = html.replace(
          /src="\/_next\/static\/chunks\/[^"]+\.js[^"]*"/g,
          'src="/_next/static/chunks/missing-in-deployment.js"'
        );
      } else if (mode === "wait") await wait;
      await route.fulfill({ response, body: html });
    }
  );
  return { counts, resume };
}

test("a pristine navigation with missing startup files can recover the new release once", async ({
  page,
}) => {
  const { counts } = await stage(page, "ready");
  await page.goto(path, { waitUntil: "commit" });
  await expect(inputEditor(page)).toBeVisible({ timeout: 15000 });
  await expect(page.locator("#startup-notice")).toBeHidden();
  expect(counts).toEqual({ documents: 2, checks: 1 });
  await page.getByRole("button", { name: "Load sample data" }).click();
  await expect(
    page.locator("#panel-output .output-status-success")
  ).toBeVisible();
});

test("an edge still serving the old document cannot trigger a reload loop", async ({
  page,
}) => {
  const { counts } = await stage(page, "still-stale");
  // Seeing a second request does not guarantee that its document has
  // committed. Evaluating in the outgoing page can race the reload.
  const reloaded = page.waitForEvent(
    "framenavigated",
    (frame) => frame === page.mainFrame() && counts.documents === 2
  );
  await page.goto(path, { waitUntil: "commit" });
  await reloaded;
  await page.waitForLoadState("load");
  const navigation = await page.evaluate(
    () =>
      (
        performance.getEntriesByType(
          "navigation"
        )[0] as PerformanceNavigationTiming
      ).type
  );
  expect(navigation).toBe("reload");
  await expect(page.locator("#startup-notice")).toBeVisible();
  expect(counts).toEqual({ documents: 2, checks: 1 });
});

test("the same release keeps the manual recovery notice", async ({ page }) => {
  const { counts } = await stage(page, "same");
  const check = page.waitForResponse(
    (r) =>
      r.request().resourceType() === "fetch" &&
      new URL(r.url()).pathname === path
  );
  await page.goto(path);
  await (await check).finished();
  await expect(page.locator("#startup-notice")).toBeVisible();
  expect(counts).toEqual({ documents: 1, checks: 1 });
});

test("interacting during the release check cancels automatic recovery", async ({
  page,
}) => {
  const { counts, resume } = await stage(page, "wait");
  await page.goto(path);
  await expect.poll(() => counts.checks).toBe(1);
  const failed = page.waitForEvent("requestfailed", {
    predicate: (r) =>
      r.resourceType() === "fetch" && new URL(r.url()).pathname === path,
  });
  await page.keyboard.press("Tab");
  await failed;
  resume();
  // Cancelling the page request does not cancel Playwright's separate
  // route.fetch(). Let the intercepted response settle before closing the tab.
  await page.unrouteAll({ behavior: "wait" });
  await expect(page.locator("#startup-notice")).toBeVisible();
  expect(counts).toEqual({ documents: 1, checks: 1 });
});

test("startup recovery does not re-request a URL with query or handoff data", async ({
  page,
}) => {
  const { counts } = await stage(page, "ready");
  await page.goto(path + "?source=example#input");
  await expect(page.locator("#startup-notice")).toBeVisible();
  expect(counts).toEqual({ documents: 1, checks: 0 });
});
