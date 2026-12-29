"use client";

import { useCallback, useEffect, useRef } from "react";

type AnalyticsEvent = "tool_view" | "tool_execute" | "tool_copy";

interface AnalyticsPayload {
  event: AnalyticsEvent;
  toolId: string;
  category?: string;
}

const ANALYTICS_ENDPOINT = "/api/analytics";

function sendEvent(payload: AnalyticsPayload): void {
  if (typeof fetch !== "function") return;

  // Beacons can attach ambient cookies and the same-origin page URL.
  // Restrict the counter to its three public fields, even on tagged links.
  void fetch(ANALYTICS_ENDPOINT, {
    mode: "same-origin",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    keepalive: true,
  }).catch(() => {
    // Analytics failures are non-fatal
  });
}

interface UseAnalyticsReturn {
  /** Track when a tool is executed (Run button / keyboard shortcut) */
  trackExecute: () => void;
  /** Track when the tool output is copied */
  trackCopy: () => void;
}

/**
 * Lightweight analytics hook for tool pages.
 *
 * - Fires a `tool_view` event once on mount
 * - Exposes `trackExecute` and `trackCopy` callbacks
 * - Counter requests omit credentials and the referring URL.
 */
export function useAnalytics(
  toolId: string,
  category?: string
): UseAnalyticsReturn {
  const viewedRef = useRef<string | null>(null);

  // Track page view once per mount
  useEffect(() => {
    if (viewedRef.current === toolId) return;
    viewedRef.current = toolId;
    sendEvent({ event: "tool_view", toolId, category });
  }, [toolId, category]);

  const trackExecute = useCallback(() => {
    sendEvent({ event: "tool_execute", toolId, category });
  }, [toolId, category]);

  const trackCopy = useCallback(() => {
    sendEvent({ event: "tool_copy", toolId, category });
  }, [toolId, category]);

  return { trackExecute, trackCopy };
}
