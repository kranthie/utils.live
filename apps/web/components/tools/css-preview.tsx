"use client";

import { useRef, useState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { Scan, Contrast } from "lucide-react";
import type { CssExample } from "@/lib/tools/css-example";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/shared/copy-button";
import "@/styles/css-demo.css";

export interface CanvasSettings {
  width?: number;
  dark?: boolean;
}

export function CssPreview({
  example,
  settings,
  onChange,
  onCopy,
}: {
  example: CssExample;
  settings: CanvasSettings;
  onChange: (settings: CanvasSettings) => void;
  onCopy?: () => void;
}): React.ReactElement {
  const t = useTranslations("tools.cssDemo");
  const frame = useRef<HTMLIFrameElement>(null);
  const [measured, setMeasured] = useState(0);
  useEffect(() => {
    const node = frame.current;
    if (!node) return;
    const observer = new ResizeObserver(() => setMeasured(node.clientWidth));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  const width = settings.width ?? measured;
  return (
    <div className="css-demo">
      <div className="css-demo-bar">
        <label className="css-demo-size">
          <span>{t("width")}</span>
          <input
            aria-label={t("width")}
            type="range"
            min={120}
            max={Math.max(1024, measured)}
            value={Math.max(120, width)}
            onChange={(event) =>
              onChange({ ...settings, width: event.target.valueAsNumber })
            }
          />
          <span aria-hidden className="font-mono">
            {width || "–"}px
          </span>
        </label>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => onChange({ ...settings, width: undefined })}
          aria-pressed={settings.width === undefined}
        >
          <Scan aria-hidden /> {t("fit")}
        </Button>
        <Button
          variant="ghost"
          size="sm"
          aria-label={t("dark")}
          title={t("dark")}
          aria-pressed={!!settings.dark}
          onClick={() => onChange({ ...settings, dark: !settings.dark })}
        >
          <Contrast aria-hidden />
        </Button>
      </div>
      <div
        className="css-demo-window"
        role="region"
        aria-label={t("preview")}
        tabIndex={0}
      >
        <iframe
          ref={frame}
          sandbox=""
          referrerPolicy="no-referrer"
          title={t("preview")}
          srcDoc={example.html}
          style={{
            width: settings.width ?? "100%",
            backgroundColor: settings.dark ? "#17221f" : "#f6f9f8",
          }}
        />
      </div>
      <div className="css-demo-footer">
        <span>{t("hint")}</span>
        <CopyButton
          label={t("markup")}
          ariaLabel={t("markup")}
          value={example.markup}
          size="sm"
          className="bg-card border-input text-foreground hover:bg-accent min-h-10 border"
          onCopy={onCopy}
        />
      </div>
    </div>
  );
}
