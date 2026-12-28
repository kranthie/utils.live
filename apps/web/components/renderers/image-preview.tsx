"use client";

import { useState, useMemo } from "react";
import Image from "next/image";
import { downloadBlob } from "@/components/shared/download-button";
import { useTranslations } from "next-intl";
import { Columns2, Download, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { PictureCanvas } from "./picture-canvas";
import {
  localImage,
  pictureFormat,
  imageBytes,
  type Pixels,
  type ImageAnalysis,
} from "@/lib/tools/image-workspace";
import { formatBytes } from "@/lib/utils";

interface ImagePreviewProps {
  src: string;
  alt: string;
  fileName?: string;
  before?: string;
  analysis?: ImageAnalysis;
}

export function ImagePreview({
  src,
  alt,
  fileName = "image",
  before,
  analysis,
}: ImagePreviewProps): React.ReactElement {
  const a = useTranslations("common.actions");
  const t = useTranslations("tools.picture");
  const source = useMemo(() => localImage(src), [src]);
  const reference = useMemo(
    () => (before ? localImage(before) : undefined),
    [before]
  );
  const format = pictureFormat(src);
  const bytes = useMemo(() => formatBytes(imageBytes(src)), [src]);
  const [loaded, setLoaded] = useState<{ src: string; size: Pixels }>();
  const dimensions = loaded?.src === src ? loaded.size : undefined;
  const [fit, setFit] = useState(1);
  const [zoom, setZoom] = useState<number>();
  const [comparing, setComparing] = useState(false);
  const [split, setSplit] = useState(50);
  const showComparison = comparing && reference && reference !== source;
  const original = analysis?.totalPixels;
  const changed = analysis?.changedPixels;
  if (!source)
    return (
      <p className="m-auto p-4 text-sm" role="alert">
        {t("invalid")}
      </p>
    );
  return (
    <div className="picture-result">
      <div className="picture-actions">
        <div className="flex min-w-0 flex-1 flex-col font-mono text-xs">
          {dimensions && (
            <span>
              {dimensions.width} × {dimensions.height} px
            </span>
          )}
          <span className="text-muted-foreground">
            {format.toUpperCase()} · {bytes}
          </span>
        </div>
        {dimensions && (
          <Button
            size="sm"
            asChild
            className="bg-brand text-brand-foreground hover:bg-brand/90 shrink-0 gap-1.5 rounded-lg"
          >
            <a download={fileName + "." + format} href={source}>
              <Download aria-hidden />
              {a("download")}
            </a>
          </Button>
        )}
      </div>
      {original && changed !== undefined && (
        <p className="picture-summary">
          <span className="inline-flex items-center gap-2">
            <span className="size-2 rounded-full bg-red-500" />
            {t("changed", {
              count: changed.toLocaleString(),
              total: original.toLocaleString(),
            })}
          </span>
          <span>
            {t("similar", {
              percent: (100 * (1 - changed / original)).toFixed(2),
            })}
          </span>
        </p>
      )}
      <PictureCanvas
        src={source}
        alt={alt}
        zoom={zoom}
        onFit={setFit}
        before={showComparison ? reference : undefined}
        split={split}
        onDimensions={(size) => setLoaded({ src, size })}
      />
      {showComparison && (
        <div className="picture-comparison">
          <span>{t("original")}</span>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            value={split}
            aria-label={t("compare")}
            onChange={(e) => setSplit(e.target.valueAsNumber)}
          />
          <span>{alt}</span>
        </div>
      )}
      <div className="picture-controls">
        {reference && reference !== source && (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-pressed={comparing}
            className="mr-auto gap-1.5 px-2"
            title={t("compare")}
            aria-label={t("compare")}
            onClick={() => setComparing(!comparing)}
          >
            <Columns2 />
            <span>{t("compare")}</span>
          </Button>
        )}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={t("zoomOut")}
          title={t("zoomOut")}
          disabled={(zoom ?? fit) <= 0.015625}
          onClick={() =>
            setZoom(
              Math.max(0.015625, 2 ** (Math.ceil(Math.log2(zoom ?? fit)) - 1))
            )
          }
        >
          <ZoomOut />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          title={t("fit")}
          aria-label={t("fit")}
          className="min-w-14 px-1 font-mono text-xs"
          onClick={() => setZoom(undefined)}
        >
          {zoom ? +(zoom * 100).toFixed(1) + "%" : t("fit")}
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          title={t("zoomIn")}
          aria-label={t("zoomIn")}
          disabled={zoom !== undefined && zoom >= 16}
          onClick={() =>
            setZoom(Math.min(16, 2 ** (Math.floor(Math.log2(zoom ?? fit)) + 1)))
          }
        >
          <ZoomIn />
        </Button>
      </div>
    </div>
  );
}

export function ImageTiles({
  report,
  columns,
}: {
  report: string;
  columns: number;
}): React.ReactElement {
  const t = useTranslations("tools.picture");
  const a = useTranslations("common.actions");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const output = useTranslations("editor.output");
  const tiles = useMemo(() => report.split("\n"), [report]);
  const name = (i: number): string =>
    "tile-" +
    (Math.floor(i / columns) + 1) +
    "-" +
    ((i % columns) + 1) +
    ".png";
  async function save(): Promise<void> {
    setSaving(true);
    setError(false);
    try {
      const { zipSync } = await import("fflate");
      // Each tile is already compressed. Store the original PNG bytes.
      const files: Record<string, Uint8Array> = {};
      tiles.forEach((src, i) => {
        files[name(i)] = Uint8Array.from(
          atob(src.slice(src.indexOf(",") + 1)),
          (v) => v.charCodeAt(0)
        );
      });
      const bytes = zipSync(files, { level: 0 });
      downloadBlob(
        new Blob([new Uint8Array(bytes)], { type: "application/zip" }),
        "tiles.zip"
      );
    } catch {
      setError(true);
    } finally {
      setSaving(false);
    }
  }
  return (
    <div className="picture-tiles">
      <div className="col-span-full flex items-center justify-between">
        <span className="text-muted-foreground font-mono text-xs">
          {tiles.length} × PNG
        </span>
        <Button
          type="button"
          disabled={saving}
          size="sm"
          onClick={() => void save()}
        >
          <Download aria-hidden />
          {a("download")} ZIP
        </Button>
      </div>
      {error && (
        <p role="alert" className="col-span-full">
          {output("error")} · ZIP
        </p>
      )}
      {tiles.map((line, i) => {
        const source = localImage(line);
        if (!source) return null;
        const row = Math.floor(i / columns) + 1,
          col = (i % columns) + 1;
        const label = t("tile", { row, col });
        return (
          <a
            key={i}
            download={name(i)}
            href={source}
            aria-label={a("download") + " " + label}
          >
            <span className="picture-checker relative block h-24 overflow-hidden rounded-md">
              <Image
                unoptimized
                fill
                src={source}
                alt=""
                style={{ objectFit: "contain" }}
              />
            </span>
            <span className="flex items-center justify-between gap-1.5 pt-2 text-sm">
              {label}
              <Download className="size-4" aria-hidden />
            </span>
          </a>
        );
      })}
    </div>
  );
}
