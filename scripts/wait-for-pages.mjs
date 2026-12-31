import { createHash } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";
import { pathToFileURL } from "node:url";
import { checkAgent } from "./check-traffic.ts";

const releasePattern = /^[a-f0-9]{64}$/;

async function read(request, url) {
  const response = await request(url, {
    redirect: "manual",
    headers: { "User-Agent": checkAgent },
    signal: AbortSignal.timeout(10_000),
  });
  if (response.headers.get("cf-mitigated") === "challenge") {
    throw new Error(
      "Cloudflare challenged the readiness check. Inspect Security Events."
    );
  }
  if (response.status !== 200 || response.redirected)
    throw new Error(
      "Unexpected Pages response (HTTP " + response.status + ")."
    );
  return response;
}

// A Pages deployment can be marked complete while an edge still serves
// the previous document or marker. Retry only a valid, older build ID.
// Browser checks independently verify the exact release after this gate.
export async function waitForPages(
  base,
  sha,
  { request = fetch, pause = wait, log = console.log } = {}
) {
  if (
    !/^https:\/\/(?:utils\.live|[a-f0-9]{8}\.utils-live\.pages\.dev)$/.test(
      base ?? ""
    ) ||
    !/^[a-f0-9]{40}$/.test(sha ?? "")
  )
    throw new Error("Missing or invalid Pages target or commit.");
  const expected = createHash("sha256").update(sha).digest("hex");
  let matches = 0;
  attempts: for (let attempt = 0; attempt < 13; attempt++) {
    if (attempt) await pause(10_000);
    const marker = await (await read(request, base + "/release.json"))
      .json()
      .catch(() => null);
    if (typeof marker?.id !== "string" || !releasePattern.test(marker.id))
      throw new Error("Invalid Pages release marker.");
    if (marker.id !== expected) {
      matches = 0;
      log("Awaiting the selected release marker.");
      continue;
    }
    // Routes can propagate independently. Check one of the workspaces
    // used by the deployed browser suite as well as the homepage.
    for (const path of ["/en", "/en/tools/csv/to-json"]) {
      const html = await (await read(request, base + path)).text();
      const build = html.match(
        /<html\b[^>]*\sdata-page-build="([a-f0-9]{64})"/
      )?.[1];
      if (!build || !releasePattern.test(build))
        throw new Error("Missing build ID in the Pages HTML for " + path);
      if (build !== expected) {
        matches = 0;
        log("Waiting for the selected release on " + path);
        continue attempts;
      }
    }
    matches++;
    if (matches === 2) {
      log("Pages marker, homepage and workspace matched the commit twice.");
      return;
    }
  }
  throw new Error("Pages did not stabilize on the selected release.");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await waitForPages(
    process.env.PLAYWRIGHT_BASE_URL,
    process.env.EXPECTED_RELEASE
  );
