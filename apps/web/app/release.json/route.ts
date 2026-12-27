import { createHash } from "node:crypto";

export const dynamic = "force-static";

// A public, opaque build identifier lets the post-deploy smoke test distinguish
// an older healthy site from the release that triggered the workflow.
export function GET(): Response {
  const commit = process.env.CF_PAGES_COMMIT_SHA ?? process.env.GITHUB_SHA;
  const id = commit
    ? createHash("sha256").update(commit).digest("hex")
    : "local";
  return Response.json({ id });
}
