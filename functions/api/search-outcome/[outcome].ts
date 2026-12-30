import { isAutomatedCheck } from "../../../scripts/check-traffic.ts";

// Only 204 responses count as search outcomes in Cloudflare HTTP analytics.
export const onRequestPost: PagesFunction<unknown, "outcome"> = ({
  params,
  request,
}) => {
  if (params.outcome !== "matched" && params.outcome !== "empty") {
    return new Response(null, { status: 404 });
  }
  if (request.headers.get("Sec-Fetch-Site") === "cross-site") {
    return new Response(null, { status: 403 });
  }
  if (isAutomatedCheck(request.headers.get("User-Agent"))) {
    return new Response(null, { status: 202 });
  }
  return new Response(null, { status: 204 });
};
