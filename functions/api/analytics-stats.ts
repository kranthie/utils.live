interface Env {
  ANALYTICS_KV: KVNamespace;
}

interface EventCounts {
  views: number;
  executions: number;
  copies: number;
}

interface ToolStats {
  toolId: string;
  views: number;
  executions: number;
  copies: number;
}

/**
 * Returns aggregated analytics for the last N days.
 * Query: GET /api/analytics-stats?days=7
 */
export const onRequestGet: PagesFunction<Env> = async ({ request, env }) => {
  const url = new URL(request.url);
  const requestedDays = Number(url.searchParams.get("days") ?? "7");
  if (!Number.isSafeInteger(requestedDays) || requestedDays < 1) {
    return Response.json(
      { error: "days must be a positive integer" },
      { status: 400 }
    );
  }
  const days = Math.min(requestedDays, 90);

  const dates: string[] = [];
  const now = new Date();
  for (let i = 0; i < days; i++) {
    const d = new Date(now);
    d.setUTCDate(d.getUTCDate() - i);
    dates.push(d.toISOString().slice(0, 10));
  }

  // List all keys for the date range
  const toolStats = new Map<string, EventCounts>();

  for (const date of dates) {
    const prefix = `stats:${date}:`;
    let cursor: string | undefined;
    do {
      const list = await env.ANALYTICS_KV.list(
        cursor ? { prefix, cursor } : { prefix }
      );
      for (let i = 0; i < list.keys.length; i += 100) {
        const keys = list.keys.slice(i, i + 100).map((key) => key.name);
        const values = await env.ANALYTICS_KV.get<EventCounts>(keys, "json");
        for (const [key, counts] of values) {
          if (!counts) continue;
          const toolId = key.slice(prefix.length);
          const total = toolStats.get(toolId) ?? {
            views: 0,
            executions: 0,
            copies: 0,
          };
          total.views += counts.views;
          total.executions += counts.executions;
          total.copies += counts.copies;
          toolStats.set(toolId, total);
        }
      }
      cursor = list.list_complete ? undefined : list.cursor;
    } while (cursor);
  }

  const sorted: ToolStats[] = Array.from(toolStats, ([toolId, counts]) => ({
    toolId,
    ...counts,
  })).sort((a, b) => b.executions - a.executions);

  return new Response(JSON.stringify({ days, tools: sorted }, null, 2), {
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "https://utils.live",
      "Cache-Control": "public, max-age=300",
    },
  });
};
