"use client";

import { CropArea } from "./crop-area";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useRef, useState, useLayoutEffect } from "react";
import {
  clampPoint,
  projectedPixel,
  type CropControls,
  type Pixels,
  type Point,
} from "@/lib/tools/image-workspace";
import "@/styles/pictures.css";

interface CanvasProps {
  src: string;
  alt: string;
  zoom?: number;
  before?: string;
  split?: number;
  point?: Point;
  crop?: CropControls;
  onPick?: (point: Point) => void;
  onFit?: (value: number) => void;
  onDimensions?: (dimensions: Pixels) => void;
}

export function PictureCanvas({
  src,
  alt,
  zoom,
  before,
  split = 50,
  point,
  onPick,
  crop,
  onDimensions,
  onFit,
}: CanvasProps): React.ReactElement {
  const t = useTranslations("tools.picture");
  const frame = useRef<HTMLDivElement>(null);
  const [viewport, setViewport] = useState<Pixels>({ width: 0, height: 0 });
  const [loaded, setLoaded] = useState<{ src: string; size?: Pixels }>();
  const size = loaded?.src === src ? loaded.size : undefined;
  const measured = viewport.width > 0 && viewport.height > 0;
  useLayoutEffect(() => {
    const node = frame.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const { width, height } = entry.contentRect;
      setViewport({ width, height });
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const fit = size
    ? Math.min(viewport.width / size.width, viewport.height / size.height, 4)
    : 1;
  useLayoutEffect(() => {
    if (fit > 0) onFit?.(fit);
  }, [onFit, fit]);
  const scale = zoom ?? fit;
  const bounds = size
    ? {
        width: Math.max(1, Math.floor(size.width * scale)),
        height: Math.max(1, Math.floor(size.height * scale)),
      }
    : { width: "100%", height: "100%" };
  const p = size && point && clampPoint(point, size);
  return (
    <div ref={frame} className="picture-canvas" data-picker={!!onPick}>
      {loaded?.src === src && !size ? (
        <p role="alert" className="bg-card m-auto rounded-md p-3 text-sm">
          {t("invalid")}
        </p>
      ) : (
        <div className="picture-plane" style={bounds}>
          <Image
            src={src}
            unoptimized
            loading="eager"
            alt={alt}
            fill
            draggable={false}
            key={src}
            style={{
              visibility: size && measured ? "visible" : "hidden",
              clipPath: before ? "inset(0 0 0 " + split + "%)" : undefined,
            }}
            onError={() => setLoaded({ src })}
            onLoad={(event) => {
              const img = event.currentTarget;
              const dimensions = {
                width: img.naturalWidth,
                height: img.naturalHeight,
              };
              setLoaded({ src, size: dimensions });
              onDimensions?.(dimensions);
            }}
          />
          {before && (
            <>
              <Image
                src={before}
                alt={t("original")}
                unoptimized
                loading="eager"
                fill
                draggable={false}
                style={{
                  objectFit: "contain",
                  clipPath: "inset(0 " + (100 - split) + "% 0 0)",
                }}
              />
              <span className="picture-divider" style={{ left: split + "%" }} />
            </>
          )}
          {crop && measured && size && <CropArea {...crop} size={size} />}
          {onPick && measured && size && p && (
            <button
              className="pixel-picker"
              type="button"
              aria-label={t("pick") + " X " + p.x + ", Y " + p.y}
              onClick={(event) => {
                if (event.detail === 0) return;
                onPick(
                  projectedPixel(
                    { x: event.clientX, y: event.clientY },
                    event.currentTarget.getBoundingClientRect(),
                    size
                  )
                );
              }}
              onKeyDown={(event) => {
                const step = event.shiftKey ? 10 : 1;
                const dx =
                  event.key === "ArrowLeft"
                    ? -step
                    : event.key === "ArrowRight"
                      ? step
                      : 0;
                const dy =
                  event.key === "ArrowUp"
                    ? -step
                    : event.key === "ArrowDown"
                      ? step
                      : 0;
                if (!dx && !dy) return;
                event.preventDefault();
                onPick(clampPoint({ x: p.x + dx, y: p.y + dy }, size));
              }}
            >
              <span
                style={{
                  left: ((p.x + 0.5) / size.width) * 100 + "%",
                  top: ((p.y + 0.5) / size.height) * 100 + "%",
                }}
              />
            </button>
          )}
        </div>
      )}
    </div>
  );
}
