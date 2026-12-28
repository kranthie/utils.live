import { releaseId } from "@/lib/release-id";

export const dynamic = "force-static";

export function GET(): Response {
  return Response.json({ id: releaseId() });
}
