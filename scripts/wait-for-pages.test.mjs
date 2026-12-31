import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { waitForPages } from "./wait-for-pages.mjs";
import { checkAgent } from "./check-traffic.ts";

const production = "https://utils.live";
const preview = "https://0123abcd.utils-live.pages.dev";
const sha = "a".repeat(40);
const current = createHash("sha256").update(sha).digest("hex");
const previous = "b".repeat(64);
const marker = (id = current) => Response.json({ id });
const home = (id = current) =>
  new Response(
    '<!DOCTYPE html><html lang="en" data-page-build="' +
      id +
      '" class="dark"><head></head><body></body></html>'
  );

function probe(base, responses, commit = sha) {
  const seen = [];
  let waits = 0;
  const done = waitForPages(base, commit, {
    request: async (url, options) => {
      assert.equal(options.headers["User-Agent"], checkAgent);
      assert.equal(options.redirect, "manual");
      assert.ok(options.signal instanceof AbortSignal);
      assert.ok(url.startsWith(base + "/"));
      seen.push(url.slice(base.length));
      const res = responses.shift();
      assert.ok(res, "Unexpected extra probe");
      return res;
    },
    pause: async (ms) => {
      assert.equal(ms, 10_000);
      waits++;
    },
    log: () => {},
  });
  return { seen, done, waited: () => waits };
}
const routes = ["/release.json", "/en", "/en/tools/csv/to-json"];
const fresh = () => [marker(), home(), home()];
test("waits for both the new release marker and its actual HTML twice in a row", async () => {
  const run = probe(production, [
    marker(previous),
    marker(),
    home(previous),
    ...fresh(),
    marker(previous),
    ...fresh(),
    ...fresh(),
  ]);
  await run.done;
  assert.deepEqual(run.seen, [
    "/release.json",
    ...routes.slice(0, 2),
    ...routes,
    "/release.json",
    ...routes,
    ...routes,
  ]);
  assert.equal(run.waited(), 5);
});
test("a stale tool page resets the count even after the homepage updates", async () => {
  const run = probe(production, [
    ...fresh(),
    marker(),
    home(),
    home(previous),
    ...fresh(),
    ...fresh(),
  ]);
  await run.done;
  assert.equal(run.waited(), 3);
  assert.deepEqual(run.seen, [...routes, ...routes, ...routes, ...routes]);
});
test("checks the immutable preview with tagged requests", async () => {
  const run = probe(preview, [...fresh(), ...fresh()]);
  await run.done;
  assert.equal(run.waited(), 1);
  assert.deepEqual(run.seen, [...routes, ...routes]);
});
test("stops on redirects, challenges, malformed metadata or failed responses", async () => {
  for (const [responses, reason] of [
    [[Response.redirect(production, 308)], /HTTP 308/],
    [
      [
        new Response(null, {
          status: 403,
          headers: { "cf-mitigated": "challenge" },
        }),
      ],
      /challenged/,
    ],
    [[new Response(null, { status: 403 })], /HTTP 403/],
    [[marker(), new Response(null, { status: 503 })], /HTTP 503/],
    [[marker(), home(), new Response(null, { status: 404 })], /HTTP 404/],
    [[new Response("<html>")], /Invalid Pages release marker/],
    [[marker(sha)], /Invalid Pages release marker/],
    [
      [
        marker(),
        new Response('<html lang="en" xdata-page-build="' + current + '">'),
      ],
      /Missing build ID/,
    ],
    [
      [
        marker(),
        new Response('<html><body data-page-build="' + current + '">'),
      ],
      /Missing build ID/,
    ],
  ]) {
    const run = probe(production, responses);
    await assert.rejects(run.done, reason);
    assert.equal(run.waited(), 0);
  }
});
test("an unchanged old deployment times out", async () => {
  const run = probe(
    production,
    Array.from({ length: 13 }, () => marker(previous))
  );
  await assert.rejects(run.done, /did not stabilize/);
  assert.equal(run.waited(), 12);
});
test("rejects branch aliases, redirects in URLs and invalid commits before connecting", async () => {
  for (const [url, id] of [
    ["https://main.utils-live.pages.dev", sha],
    [production + "?extra", sha],
    [production + ".example.com", sha],
    ["http://utils.live", sha],
    [production, "abc"],
    [undefined, sha],
  ]) {
    const run = probe(url, [], id);
    await assert.rejects(run.done, /invalid Pages target or commit/);
    assert.equal(run.seen.length, 0);
  }
});
