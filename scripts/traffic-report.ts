import { automationMarkers } from "./check-traffic";

// Aggregate-only reporting. Never request IPs, user agents, paths or referrers
// as dimensions. Cloudflare keeps the original edge totals for diagnostics.
async function cloudflare<T>(path: string, body?: unknown): Promise<T> {
  const token = process.env.CLOUDFLARE_API_TOKEN?.trim();
  if (!token) throw new Error("Set CLOUDFLARE_API_TOKEN with read access.");
  const response = await fetch("https://api.cloudflare.com/client/v4/" + path, {
    headers: {
      Authorization: "Bearer " + token,
      "Content-Type": "application/json",
    },
    ...(body ? { method: "POST", body: JSON.stringify(body) } : {}),
    redirect: "error",
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok)
    throw new Error(`Cloudflare returned HTTP ${response.status}`);
  const result = (await response.json()) as T & { errors?: unknown[] };
  if (result.errors?.length)
    throw new Error("Cloudflare could not return the requested metrics.");
  return result;
}

type Count = { count: number };
interface Day {
  requests: Count[];
  excluded: Count[];
  html: (Count & { dimensions: { verifiedBotCategory: string } })[];
}

async function report(): Promise<void> {
  const date =
    process.argv[2] ??
    new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(date) ||
    !Number.isFinite(Date.parse(date)) ||
    new Date(date).toISOString().slice(0, 10) !== date
  ) {
    throw new Error("Expected a UTC date in YYYY-MM-DD format.");
  }
  const { result } = await cloudflare<{
    result: { id: string; name: string }[];
  }>("zones?name=utils.live");
  const zone = result.find((entry) => entry.name === "utils.live");
  if (!zone) throw new Error("Cloudflare zone utils.live is unavailable.");
  const match = (op: "like" | "notlike"): string =>
    automationMarkers
      .map((marker) => `{userAgent_${op}:"%${marker}%"}`)
      .join(",");
  const common =
    'date:$date,clientRequestHTTPHost:"utils.live",requestSource:"eyeball"';
  const retained = `${common},AND:[${match("notlike")}]`;
  const query = `query($zone:string!,$date:Date!) {
    viewer { zones(filter:{zoneTag:$zone}) {
      requests:httpRequestsAdaptiveGroups(limit:1,filter:{${retained}}){count}
      excluded:httpRequestsAdaptiveGroups(limit:1,filter:{${common},OR:[${match("like")}]}){count}
      html:httpRequestsAdaptiveGroups(limit:100,filter:{${retained},edgeResponseStatus:200,edgeResponseContentTypeName:"html"}){
        count dimensions{verifiedBotCategory}
      }
    }}
  }`;
  const { data } = await cloudflare<{ data: { viewer: { zones: Day[] } } }>(
    "graphql",
    {
      query,
      variables: { zone: zone.id, date },
    }
  );
  const day = data.viewer.zones[0];
  if (!day || day.html.length === 100)
    throw new Error("Missing or truncated Cloudflare results.");
  const counts = (rows: Count[]): number =>
    rows.reduce((sum, row) => sum + row.count, 0);
  const bots = day.html.filter((row) => row.dimensions.verifiedBotCategory);
  process.stdout.write(
    JSON.stringify(
      {
        dateUTC: date,
        estimatedRequestsExcludingChecks: counts(day.requests),
        estimatedExcludedChecks: counts(day.excluded),
        estimatedHTMLExcludingChecks: counts(day.html),
        estimatedVerifiedBotHTML: counts(bots),
        estimatedHTMLWithoutChecksOrVerifiedBots:
          counts(day.html) - counts(bots),
      },
      null,
      2
    ) + "\n"
  );
}

report().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : "Traffic report failed."
  );
  process.exitCode = 1;
});
