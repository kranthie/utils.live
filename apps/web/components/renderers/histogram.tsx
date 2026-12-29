"use client";

import { useTranslations } from "next-intl";
import type { ImageAnalysis } from "@/lib/tools/image-workspace";
import "@/styles/histogram.css";

// The published example and the live report use the same labeled bins.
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
