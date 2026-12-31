import { createHash } from "node:crypto";
import { setTimeout as wait } from "node:timers/promises";

type ProbeResponse = {
  status: number;
  redirected: boolean;
  headers: Pick<Headers, "get">;
  json: () => Promise<unknown>;
  text: () => Promise<string>;
};
export type Probe = (url: string) => Promise<ProbeResponse>;

const releasePattern = /^[a-f0-9]{64}$/;

async function read(probe: Probe, url: string): Promise<ProbeResponse> {
  const response = await probe(url);
  if (response.headers.get("cf-mitigated") === "challenge") {
    throw new Error(
      "Cloudflare challenged the readiness check. Inspect Security Events."
    );
  }
  if (response.redirected) throw new Error("Unexpected Pages redirect.");
  if (response.status !== 200)
    throw new Error(
      "Unexpected Pages response (HTTP " + response.status + ")."
    );
  return response;
}

function report(message: string): void {
  process.stdout.write(message + "\n");
}

// A Pages deployment can be marked complete while an edge still serves
// the previous document or marker. Retry only a valid, older build ID.
// Browser checks independently verify the exact release after this gate.
export async function waitForPages(
  base: string | undefined,
  sha: string | undefined,
  {
    probe,
    pause = wait,
    log = report,
  }: {
    probe: Probe;
    pause?: (ms: number) => Promise<void>;
    log?: (message: string) => void;
  }
): Promise<void> {
  if (
    !base ||
    !sha ||
    !/^https:\/\/(?:utils\.live|[a-f0-9]{8}\.utils-live\.pages\.dev)$/.test(
      base
    ) ||
    !/^[a-f0-9]{40}$/.test(sha)
  )
    throw new Error("Missing or invalid Pages target or commit.");
  const expected = createHash("sha256").update(sha).digest("hex");
  let matches = 0;
  attempts: for (let attempt = 0; attempt < 13; attempt++) {
    if (attempt) await pause(10_000);
    const marker = await (await read(probe, base + "/release.json"))
      .json()
      .catch(() => null);
    if (
      !marker ||
      typeof marker !== "object" ||
      !("id" in marker) ||
      typeof marker.id !== "string" ||
      !releasePattern.test(marker.id)
    )
      throw new Error("Invalid Pages release marker.");
    if (marker.id !== expected) {
      matches = 0;
      log("Awaiting the selected release marker.");
      continue;
    }
    // Routes can propagate independently. Check one of the workspaces
    // used by the deployed browser suite as well as the homepage.
    for (const path of ["/en", "/en/tools/csv/to-json"]) {
      const html = await (await read(probe, base + path)).text();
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
