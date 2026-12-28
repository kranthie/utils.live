export const qrTools = [
  "diagram/qr-code-generator",
  "diagram/qr-with-logo",
  "diagram/styled-qr-code",
  "diagram/wifi-qr-code",
  "diagram/vcard-qr-code",
  "diagram/url-qr-code",
];
export const liveDrawings = [
  "svg/svg-wave-generator",
  "svg/svg-blob-generator",
  "svg/svg-pattern-generator",
  "svg/svg-avatar-generator",
  "svg/svg-divider-generator",
  "svg/svg-background-generator",
  "image/placeholder-image",
];

// Only generated standalone images get raster actions. General HTML editors,
// user-provided XML and multi-image sprites have a separate output contract.
export const artworkTools = [
  ...qrTools,
  ...liveDrawings,
  "diagram/code128-generator",
  "diagram/code39-generator",
  "diagram/ean13-generator",
  "diagram/ean8-generator",
  "diagram/upc-a-generator",
  "diagram/upc-e-generator",
  "diagram/itf-generator",
  "diagram/pie-chart-generator",
  "diagram/scatter-plot-generator",
  "diagram/area-chart-generator",
  "diagram/radar-chart-generator",
  "diagram/sparkline-generator",
  "html/favicon-generator",
];

export function liveArtwork(id: string): boolean {
  return id === "diagram/qr-code-generator" || liveDrawings.includes(id);
}

export type ArtworkBackdrop = "grid" | "light" | "dark";

export function showBackdrop(id?: string): boolean {
  return !!id && (liveDrawings.includes(id) || id === "html/favicon-generator");
}
