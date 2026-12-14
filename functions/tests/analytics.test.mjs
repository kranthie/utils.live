import assert from "node:assert/strict";
import { test } from "node:test";
import { onRequestGet } from "../api/analytics-stats.ts";
import { onRequestPost } from "../api/analytics.ts";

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
