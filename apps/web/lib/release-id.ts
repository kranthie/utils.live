import { createHash } from "node:crypto";

// Use the same opaque identifier in the exported document and release.json.
export function releaseId(): string {
  const commit = process.env.CF_PAGES_COMMIT_SHA ?? process.env.GITHUB_SHA;
  return commit ? createHash("sha256").update(commit).digest("hex") : "local";
}
