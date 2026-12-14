import assert from "node:assert/strict";
import { test } from "node:test";
import { onRequestPost } from "../api/search-outcome/[outcome].ts";

function report(outcome, site) {
  const request = new Request(
    "https://utils.live/api/search-outcome/" + outcome,
    {
      method: "POST",
      headers: { "Sec-Fetch-Site": site },
    }
  );
  return onRequestPost({ params: { outcome }, request });
}

test("only the two palette outcomes return a countable response", async () => {
  for (const value of ["empty", "matched"]) {
    assert.equal((await report(value, "same-origin")).status, 204);
  }
  assert.equal((await report("other", "same-origin")).status, 404);
  assert.equal((await report("empty", "cross-site")).status, 403);
});
