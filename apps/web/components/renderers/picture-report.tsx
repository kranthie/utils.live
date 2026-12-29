"use client";

import { useTranslations } from "next-intl";
import { Palette, ColorValue } from "./color-swatch";
import type { ImageAnalysis } from "@/lib/tools/image-workspace";
import "@/styles/pictures.css";

export function Histogram({
  bins,
}: {
  bins: NonNullable<ImageAnalysis["bins"]>;
}): React.ReactElement {
  const t = useTranslations("tools.palette");
  const peak = Math.max(...bins.flat(), 1);
  const channels = ["red", "green", "blue"] as const;
  return (
    <figure className="rgb-histogram mb-3">
      <figcaption className="mb-2 flex flex-wrap gap-4 text-xs">
        {channels.map((channel, i) => (
          <span key={channel} className="flex items-center gap-1.5">
            <span className="size-2 rounded-full" data-channel={channel} />
            {t(channel)} · {"RGB"[i]}
          </span>
        ))}
      </figcaption>
      <div className="picture-chart">
        {bins.map((values, i) => {
          const text =
            i * 16 +
            "–" +
            (i * 16 + 15) +
            " · " +
            values.map((v, j) => "RGB"[j] + " " + v).join(" · ");
          return (
            <div key={i} title={text} aria-label={text} role="img">
              {values.map((n, j) => (
                <span
                  key={j}
                  data-channel={channels[j]}
                  style={{ height: (100 * n) / peak + "%" }}
                />
              ))}
            </div>
          );
        })}
      </div>
      <div className="text-muted-foreground flex justify-between py-1 font-mono text-xs">
        <span>0</span>
        <span>128</span>
        <span>255</span>
      </div>
    </figure>
  );
}

export function PictureReport({
  toolId,
  report,
  analysis,
}: {
  toolId: string;
  report: string;
  analysis?: ImageAnalysis;
}): React.ReactElement {
  const dominant = toolId === "image/dominant-colors";
  const swatches = dominant
    ? [
        ...report.matchAll(
          /^\d+\.\s+(#[0-9a-f]{6})\s+RGB\([^\n]+\)\s+([\d.]+%)$/gim
        ),
      ].map((m) => ({ hex: m[1]!, value: m[1]!, label: m[2] }))
    : [];
  const picked =
    toolId === "image/color-picker-from-image"
      ? report.match(/HEX:\s*(#[0-9a-f]{6})/i)?.[1]
      : undefined;
  const rows = report.split("\n").filter((v) => v.trim() && !/^=+$/.test(v));
  return (
    <div className="color-preview" dir="ltr">
      <div>
        {analysis?.bins && <Histogram bins={analysis.bins} />}
        {picked && (
          <div
            className="color-band"
            style={{ backgroundColor: picked }}
            aria-hidden
          />
        )}
        {swatches.length ? (
          <Palette colors={swatches} />
        ) : (
          rows.map((line, i) => {
            if (
              analysis?.bins &&
              (/^\s+\d{3}-\d{3}/.test(line) || line.startsWith("Distribution"))
            )
              return null;
            const field = /^([^:]+):\s+(.+)$/.exec(line.trim());
            if (!field)
              return (
                <p key={i} className="mt-3 mb-1 text-sm font-medium first:mt-0">
                  {line}
                </p>
              );
            return (
              <ColorValue key={i} label={field[1]!.trim()} value={field[2]!} />
            );
          })
        )}
      </div>
    </div>
  );
}
