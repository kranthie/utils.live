// Cloudflare aggregates requests to these two fixed paths. Query text stays in the browser.
export function reportPaletteOutcome(hasResults: boolean): void {
  const outcome = hasResults ? "matched" : "empty";
  void fetch(`/api/search-outcome/${outcome}`, {
    method: "POST",
    mode: "same-origin",
    credentials: "omit",
    referrerPolicy: "no-referrer",
    keepalive: true,
  }).catch(() => {
    // Reporting is optional; closing the palette never depends on delivery.
  });
}
