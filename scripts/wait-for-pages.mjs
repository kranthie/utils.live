import { pathToFileURL } from "node:url";
import { checkAgent } from "./check-traffic.ts";
import { waitForPages as verify } from "../apps/web/e2e/pages-readiness.ts";

// Independent HTTP check for local diagnostics. The deployment job uses
// the same release validation with its existing browser test fixture.
export async function waitForPages(
  base,
  sha,
  { request = fetch, pause, log } = {}
) {
  return verify(base, sha, {
    probe: (url) =>
      request(url, {
        redirect: "manual",
        headers: { "User-Agent": checkAgent },
        signal: AbortSignal.timeout(10_000),
      }),
    pause,
    log,
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href)
  await waitForPages(
    process.env.PLAYWRIGHT_BASE_URL,
    process.env.EXPECTED_RELEASE
  );
