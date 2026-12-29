import type { BitMatrix } from "qrcode";

import { escapeAttribute } from "../../core/svg-attribute";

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
  // A filled horizontal run has exactly the same edges as the adjacent
  // square modules. Keep separate ink and paper layers over the logo.
  let foreground = "";
  let background = "";
  for (let row = 0; row < count; row++) {
    const y = margin + row * step;
    let from = 0;
    let active = 0;
    for (let col = 0; col <= count; col++) {
      const x = margin + col * step;
      const overlapsLogo =
        width > 0 && x < end && x + step > start && y < end && y + step > start;
      // 0 leaves the existing background visible. Reserved light modules
      // must also be painted when they overlap the center placeholder.
      let color = 0;
      if (col < count && (!overlapsLogo || modules.isReserved(row, col))) {
        if (modules.data[row * count + col]) color = 1;
        else if (overlapsLogo) color = 2;
      }
      if (color === active) continue;
      if (active) {
        const length = x - from;
        const run = `M${from} ${y}h${length}v${step}h-${length}z`;
        if (active === 1) foreground += run;
        else background += run;
      }
      from = x;
      active = color;
    }
  }
  if (background) svg += `<path fill="${paper}" d="${background}"/>`;
  if (foreground) svg += `<path fill="${ink}" d="${foreground}"/>`;
  return svg + "</svg>";
}
