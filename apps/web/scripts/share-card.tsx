import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createRequire } from "node:module";
import { Resvg } from "@resvg/resvg-js";
import { iconMap } from "../components/shared/lucide-icon";

export interface Card {
  title: string;
  eyebrow: string;
  summary: string;
  name: string;
  tone: string;
}

const palette: Record<string, string> = {
  teal: "#68dfc4",
  amber: "#ffb277",
  blue: "#8ec2ff",
  rose: "#ff9eb9",
  indigo: "#bbb2ff",
  grape: "#e5a6f6",
};
const font = {
  loadSystemFonts: false,
  fontFiles: [
    createRequire(import.meta.url).resolve(
      "next/dist/compiled/@vercel/og/Geist-Regular.ttf"
    ),
  ],
  defaultFontFamily: "Geist",
};

function raster(svg: React.ReactElement): Resvg {
  return new Resvg(renderToStaticMarkup(svg), { font });
}

// Use the same local font for layout and rendering. Estimate neither character
// widths nor title length, and never draw a fragment of the last word.
function width(text: string): number {
  const image = raster(
    <svg xmlns="http://www.w3.org/2000/svg" width="5000" height="150">
      <text x="0" y="110" fontFamily="Geist" fontSize="100">
        {text}
      </text>
    </svg>
  );
  const box = image.getBBox();
  if (!box) throw new Error("Empty sharing text " + text);
  return (box.x + box.width) / 100;
}

function fit(
  value: string,
  start: number,
  minimum: number,
  maxLines: number,
  maxHeight = Infinity
): { lines: string[]; size: number } {
  const limit = 700;
  const widths = new Map<string, number>();
  function measure(s: string): number {
    if (!widths.has(s)) widths.set(s, width(s));
    return widths.get(s)!;
  }
  const words = value.trim().split(/\s+/);
  for (let size = start; size >= minimum; size -= 2) {
    const lines: string[] = [];
    let line = "";
    for (const word of words) {
      const next = line ? line + " " + word : word;
      if (line && measure(next) * size > limit) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
    if (
      lines.length * size * 1.07 > maxHeight ||
      lines.length > maxLines ||
      lines.some((row) => measure(row) * size > limit)
    )
      continue;
    // Balance a short last line with the one above it while keeping word order.
    for (let i = lines.length - 1; i > 0; i--) {
      const prior = lines[i - 1]!.split(" ");
      while (prior.length > 1) {
        const next = prior.pop()! + " " + lines[i]!;
        const shorter = prior.join(" ");
        if (
          measure(next) >= measure(lines[i - 1]!) ||
          measure(next) * size > limit
        )
          break;
        lines[i - 1] = shorter;
        lines[i] = next;
      }
    }
    return { lines, size };
  }
  throw new Error("Sharing text needs a shorter sentence: " + value);
}

export function renderCard({
  title,
  summary,
  eyebrow,
  name,
  tone,
}: Card): Buffer {
  const accent = palette[tone];
  const Icon = iconMap[name];
  if (!Icon || !accent) throw new Error("Missing tool symbol for " + title);
  const intro = fit(summary, 32, 24, 4);
  const bodyHeight = intro.lines.length * intro.size * 1.28;
  const heading = fit(title, 82, 38, 3, 355 - bodyHeight);
  const block = heading.size * 1.07 * heading.lines.length + bodyHeight + 78;
  const top = 138 + (434 - block) / 2;
  const titleY = top + 55 + heading.size * 0.8;
  const summaryY = top + 55 + heading.lines.length * heading.size * 1.07 + 42;
  const label = eyebrow.toUpperCase();
  if (
    width(label) * 24 + label.length * 2 > 700 ||
    top < 120 ||
    summaryY + bodyHeight - intro.size * 0.8 > 582
  )
    throw new Error("Sharing layout exceeds bounds for " + title);
  const image = raster(
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="1200"
      height="630"
      fontFamily="Geist"
    >
      <defs>
        <pattern
          id="points"
          width="32"
          height="32"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="16" cy="16" r="1.85" fill={accent} opacity=".24" />
        </pattern>
      </defs>
      <rect width="1200" height="630" fill="#101919" />
      <rect x="770" width="430" height="630" fill="url(#points)" />
      <g transform="translate(64 52)">
        <g transform="scale(1.75)">
          <rect width="36" height="36" rx="9" fill="#00796a" />
          <path
            d="m8 10 8 8-8 8"
            fill="none"
            stroke="#fff"
            strokeWidth="3.8"
            strokeLinejoin="round"
          />
          <path d="M18 24h10" stroke="#ff9254" strokeWidth="3.8" />
        </g>
        <text
          x="80"
          y="47"
          fontSize="46"
          fill="#fff"
          stroke="#fff"
          strokeWidth="1.6"
          letterSpacing="-1.6"
        >
          utils
          <tspan fill="#68dfc4" stroke="#68dfc4">
            .live
          </tspan>
        </text>
      </g>
      <text
        x="66"
        y={top + 20}
        fill={accent}
        fontSize="24"
        stroke={accent}
        strokeWidth=".45"
        letterSpacing="2"
      >
        {label}
      </text>
      {heading.lines.map((s, i) => (
        <text
          key={i}
          x="63"
          y={titleY + i * heading.size * 1.07}
          fontSize={heading.size}
          fill="#f9fdfc"
          stroke="#f9fdfc"
          strokeWidth={heading.size * 0.026}
          strokeLinejoin="round"
          letterSpacing={-heading.size * 0.026}
        >
          {s}
        </text>
      ))}
      {intro.lines.map((s, i) => (
        <text
          key={i}
          x="66"
          y={summaryY + i * intro.size * 1.28}
          fontSize={intro.size}
          fill="#c1d1ce"
        >
          {s}
        </text>
      ))}
      <g transform="translate(975 308)">
        {[-14, -7, 0].map((angle, i) => (
          <rect
            key={i}
            x="-132"
            y="-132"
            width="264"
            height="264"
            rx="56"
            fill="#132223"
            stroke={accent}
            strokeOpacity={0.25 + 0.18 * i}
            strokeWidth="2"
            transform={
              "translate(" +
              (i - 2) * 9 +
              " " +
              (2 - i) * 17 +
              ") rotate(" +
              angle +
              ")"
            }
          />
        ))}
        <rect
          x="-132"
          y="-132"
          width="264"
          height="264"
          rx="56"
          fill={accent}
          opacity=".09"
        />
        <g transform="translate(-72 -72)">
          <Icon size={144} color={accent} strokeWidth={1.55} />
        </g>
      </g>
    </svg>
  );
  return image.render().asPng();
}
