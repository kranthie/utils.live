import assert from "node:assert/strict";
import { test } from "node:test";
import { onRequestGet } from "../api/analytics-stats.ts";
import { onRequestPost } from "../api/analytics.ts";
import { onRequestPost as outcome } from "../api/search-outcome/[outcome].ts";

test("synthetic checks cannot write tool stats or return a countable search response", async () => {
  const writes = [];
  let reads = 0;
  const env = {
    ANALYTICS_KV: {
      async get() {
        reads++;
        return null;
      },
      async put(key, raw) {
        writes.push([key, JSON.parse(raw)]);
      },
    },
  };
  for (const agent of [
    "Mozilla/5.0 Chrome/136.0 UtilsLiveCheck/1.0",
    "UtilsLiveCheck/1.0",
    "Mozilla/5.0 HeadlessChrome/131.0",
    "Chrome-Lighthouse",
    "Playwright/1.58.0",
    "Mozilla/5.0 Chrome/136.0",
  ]) {
    const normal = agent === "Mozilla/5.0 Chrome/136.0";
    const headers = { "User-Agent": agent };
    for (const event of ["tool_view", "tool_execute", "tool_copy"]) {
      const request = new Request("https://utils.live/api/analytics", {
        method: "POST",
        headers,
        body: JSON.stringify({ event, toolId: "json/formatter" }),
      });
      const response = await onRequestPost({ request, env });
      assert.equal(response.status, normal ? 200 : 202);
    }
    for (const value of ["matched", "empty"]) {
      const request = new Request(
        "https://utils.live/api/search-outcome/" + value,
        {
          method: "POST",
          headers,
        }
      );
      const response = await outcome({ request, params: { outcome: value } });
      assert.equal(response.status, normal ? 204 : 202);
    }
    if (!normal) {
      assert.equal(reads, 0);
      assert.equal(writes.length, 0);
    }
  }
  assert.equal(reads, 3);
  assert.deepEqual(
    writes.map(([, stats]) => stats),
    [
      { views: 1, executions: 0, copies: 0 },
      { views: 0, executions: 1, copies: 0 },
      { views: 0, executions: 0, copies: 1 },
    ]
  );
});

test("invalid events and time windows are rejected before accessing KV", async () => {
  for (const body of [null, { event: "unknown", toolId: "text/diff" }]) {
    const request = new Request("https://example.org/api/analytics", {
      method: "POST",
      body: JSON.stringify(body),
    });
    assert.equal((await onRequestPost({ request, env: {} })).status, 400);
  }
  for (const days of ["0", "bad", "-1"]) {
    const request = new Request(
      `https://example.org/api/analytics-stats?days=${days}`
    );
    assert.equal((await onRequestGet({ request, env: {} })).status, 400);
  }
});

test("reads all KV pages, batches values, and handles expired keys", async () => {
  const calls = [];
  const kv = {
    async list({ prefix, cursor }) {
      if (cursor)
        return { keys: [{ name: prefix + "text/diff" }], list_complete: true };
      const keys = Array.from({ length: 101 }, (_, n) => ({
        name: prefix + n,
      }));
      return { keys, list_complete: false, cursor: "next" };
    },
    async get(keys) {
      calls.push(keys.length);
      return new Map(
        keys.map((k) => [
          k,
          k.endsWith(":0")
            ? null
            : { views: 1, copies: 0, executions: k.endsWith("diff") ? 2 : 0 },
        ])
      );
    },
  };
  const request = new Request("https://example.org/api/analytics-stats?days=1");
  const response = await onRequestGet({ request, env: { ANALYTICS_KV: kv } });
  const { tools } = await response.json();
  assert.deepEqual(calls, [100, 1, 1]);
  assert.equal(tools.length, 101);
  assert.equal(tools[0].toolId, "text/diff");
});
