import type { BitMatrix } from "qrcode";

export function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

export function modulesToSvg(
  modules: BitMatrix,
  size: number,
  darkColor: string,
  lightColor: string,
  logoWidth = 0
): string {
  const count = modules.size;
  const step = Math.max(1, Math.floor(size / (count + 8)));
  const total = Math.max(size, (count + 8) * step);
  const margin = Math.floor((total - count * step) / 2);
  const ink = escapeAttribute(darkColor);
  const paper = escapeAttribute(lightColor);
  let svg = `<svg shape-rendering="crispEdges" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${size}" height="${size}"><rect width="${total}" height="${total}" fill="${paper}"/>`;

  // Bound the center window relative to the encoded symbol, even on a small export.
  const width = Math.min((logoWidth * total) / size, count * step * 0.2);
  const start = (total - width) / 2;
  const end = start + width;
  if (width > 0) {
    svg += `<rect x="${start}" y="${start}" width="${width}" height="${width}" fill="${paper}" stroke="${ink}" stroke-width="1"/><text x="${total / 2}" y="${total / 2}" text-anchor="middle" dominant-baseline="central" font-family="sans-serif" font-size="${width / 4}" fill="${ink}">LOGO</text>`;
  }
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      const x = margin + col * step;
      const y = margin + row * step;
      const overlapsLogo =
        width > 0 && x < end && x + step > start && y < end && y + step > start;
      // Preserve functional patterns, including light alignment modules inside the logo.
      if (overlapsLogo && !modules.isReserved(row, col)) continue;
      const dark = modules.data[row * count + col];
      if (dark || overlapsLogo) {
        svg += `<rect x="${x}" y="${y}" width="${step}" height="${step}" fill="${dark ? ink : paper}"/>`;
      }
    }
  }
  return svg + "</svg>";
}
