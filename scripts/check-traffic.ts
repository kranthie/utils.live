// A public, stable product token. No job IDs, URLs or user identifiers.
export const checkAgent = "UtilsLiveCheck/1.0";
export const automationMarkers = [
  checkAgent,
  "HeadlessChrome/",
  "Playwright/",
  "Chrome-Lighthouse",
] as const;

// Only used by counters. Page content and access are identical for all agents.
export function isAutomatedCheck(agent: string | null): boolean {
  return Boolean(
    agent && automationMarkers.some((marker) => agent.includes(marker))
  );
}
