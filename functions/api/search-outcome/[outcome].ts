// Count successful POSTs to each fixed path in Cloudflare HTTP analytics.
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
  return new Response(null, { status: 204 });
};
