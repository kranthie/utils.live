"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import {
  CheckCircle2,
  CircleAlert,
  Download,
  Loader2,
  ScanLine,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { downloadBlob } from "@/components/shared/download-button";
import "@/styles/pictures.css";
import { cn } from "@/lib/utils";
import { qrTools, type ArtworkBackdrop } from "@/lib/tools/artwork";
import { rasterSizes, asPng, rasterize, scan } from "@/lib/tools/svg-raster";

type Action = "save" | "scan";
type Status = "readable" | "unreadable" | "unavailable" | "error";

export function ArtworkActions({
  source,
  toolId,
  filename,
  scale,
  onScaleChange,
  backdrop,
  onBackdropChange,
  onDownload,
}: {
  source: string;
  toolId: string;
  filename: string;
  scale: number;
  backdrop?: ArtworkBackdrop;
  onBackdropChange: (value: ArtworkBackdrop) => void;
  onScaleChange: (value: number) => void;
  onDownload?: () => void;
}): React.ReactElement {
  const t = useTranslations("tools.artwork");
  const [busy, setBusy] = useState<Action>();
  const [status, setStatus] = useState<Status>();
  const task = useRef<AbortController | null>(null);
  useEffect(() => () => task.current?.abort(), [source]);
  const choices = rasterSizes(source);
  const size = choices.find((s) => s.scale === scale) ?? choices[0];
  const qr = qrTools.includes(toolId);

  async function perform(action: Action): Promise<void> {
    if (!size || busy) return;
    const controller = new AbortController();
    task.current = controller;
    const signal = controller.signal;
    setBusy(action);
    setStatus(undefined);
    try {
      const canvas = await rasterize(source, size);
      signal.throwIfAborted();
      if (action === "scan") {
        const ok = await scan(canvas, signal);
        if (!signal.aborted) setStatus(ok ? "readable" : "unreadable");
      } else {
        const blob = await asPng(canvas);
        if (signal.aborted) return;
        downloadBlob(
          blob,
          filename.replace(/\.svg$/i, "") +
            (size.scale > 1 ? "@" + size.scale + "x" : "") +
            ".png"
        );
        onDownload?.();
      }
    } catch {
      if (!signal.aborted)
        setStatus(action === "scan" ? "unavailable" : "error");
    } finally {
      if (!signal.aborted) setBusy(undefined);
    }
  }
  if (!size)
    return (
      <p className="text-muted-foreground border-t px-3 py-2 text-sm">
        {t("sizeLimit")}
      </p>
    );
  const Icon = status === "readable" ? CheckCircle2 : CircleAlert;
  return (
    <div className="bg-card @container shrink-0 space-y-2 border-t p-2 sm:px-3">
      <div className="flex flex-wrap items-center gap-2">
        <select
          aria-label={t("dimensions")}
          value={size.scale}
          disabled={!!busy}
          className={cn(
            "bg-card min-h-10 max-w-full min-w-0 flex-auto rounded-lg border px-1.5 font-mono text-xs sm:min-h-9 @min-[26rem]:mr-auto @min-[26rem]:flex-none",
            (qr || backdrop) && "@max-[26rem]:basis-full"
          )}
          onChange={(e) => {
            setStatus(undefined);
            onScaleChange(Number(e.target.value));
          }}
        >
          {choices.map((s) => (
            <option key={s.scale} value={s.scale}>
              {s.scale}× · {s.width} × {s.height}
            </option>
          ))}
        </select>
        {backdrop && (
          <div
            role="group"
            aria-label={t("background")}
            className="flex items-center gap-0.5"
          >
            {(["grid", "light", "dark"] as const).map((option) => (
              <button
                type="button"
                key={option}
                aria-pressed={option === backdrop}
                title={t(option)}
                aria-label={t(option)}
                className="hover:bg-muted text-muted-foreground aria-pressed:border-primary aria-pressed:bg-muted grid size-10 cursor-pointer place-items-center rounded-lg border border-transparent sm:size-9"
                onClick={() => onBackdropChange(option)}
              >
                <span
                  aria-hidden
                  className={cn(
                    "border-muted-foreground/50 size-5 rounded-md border",
                    option === "grid"
                      ? "picture-checker"
                      : option === "light"
                        ? "bg-white"
                        : "bg-[#101414]"
                  )}
                />
              </button>
            ))}
          </div>
        )}
        {qr && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!!busy}
            className="grow @min-[26rem]:grow-0"
            onClick={() => void perform("scan")}
          >
            {busy === "scan" ? (
              <Loader2 className="animate-spin" aria-hidden />
            ) : (
              <ScanLine aria-hidden />
            )}
            {t("scan")}
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label={t("download")}
          className="grow @min-[26rem]:grow-0"
          disabled={!!busy}
          onClick={() => void perform("save")}
        >
          {busy === "save" ? (
            <Loader2 className="animate-spin" aria-hidden />
          ) : (
            <Download aria-hidden />
          )}
          PNG
        </Button>
      </div>
      <p
        role="status"
        className="flex items-start gap-1.5 text-xs leading-relaxed wrap-anywhere empty:hidden"
      >
        {status && (
          <>
            <Icon
              className={
                status === "readable"
                  ? "text-primary mt-0.5 size-4 shrink-0"
                  : "mt-0.5 size-4 shrink-0"
              }
              aria-hidden
            />
            {t(status)}
          </>
        )}
      </p>
    </div>
  );
}
