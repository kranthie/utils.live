"use client";

import { useTranslations } from "next-intl";
import { ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";

export function PreviewZoom({
  fit,
  zoom,
  setZoom,
}: {
  fit: number;
  zoom: number | undefined;
  setZoom: (level: number | undefined) => void;
}): React.ReactElement {
  const t = useTranslations("tools.picture");
  return (
    <>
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
    </>
  );
}
