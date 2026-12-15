"use client";

import { useState, useEffect, useCallback, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ArrowUp, GripVertical, GripHorizontal } from "lucide-react";
import type { ToolTierValue } from "@utils-live/tools/constants";
import { useIsMobile } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";

interface Tool {
  id: string;
  name: string;
  description: string;
  icon: string;
  tier: ToolTierValue;
}

interface ToolLayoutProps {
  /**
   * Tool metadata
   */
  tool: Tool;
  /**
   * Children (typically InputPanel and OutputPanel)
   */
  children: ReactNode;
  /**
   * Panel orientation
   * @default "horizontal" on desktop, "vertical" on mobile
   */
  orientation?: "horizontal" | "vertical";
  /**
   * Initial split ratio (0.0 to 1.0)
   * @default 0.5
   */
  defaultSplitRatio?: number;
  /**
   * Whether panels can be resized
   * @default true
   */
  resizable?: boolean;
  /** Accessible names for the stacked mobile regions. */
  inputLabel?: string;
  outputLabel?: string;
  isGenerator?: boolean;
  isImage?: boolean;
  interactiveOutput?: boolean;
}

/** A jump is explicit. Results never move the page or steal editing focus. */
export function jumpToPanel(target: "input" | "output"): void {
  const panel = document.getElementById("panel-" + target);
  panel?.focus({ preventScroll: true });
  panel?.scrollIntoView({ block: "start" });
}

export function ToolLayout({
  tool,
  children,
  orientation: orientationProp,
  defaultSplitRatio = 0.5,
  resizable = true,
  inputLabel = "Input",
  outputLabel = "Output",
  isGenerator = false,
  isImage = false,
  interactiveOutput = false,
}: ToolLayoutProps): React.ReactElement {
  const t = useTranslations("tools.shell");
  const isMobile = useIsMobile();
  const orientation = orientationProp ?? (isMobile ? "vertical" : "horizontal");

  const splitStorageKey = `utils.live:panel-split:${tool.id}:${orientation}`;

  // Read localStorage lazily in the initializer, but guard against SSR where
  // `window` is undefined. On the server the default is used; on the client
  // the persisted value is read synchronously before first paint, avoiding
  // both a hydration mismatch (because the tool page is client-rendered for
  // hydration anyway) and a cascading-setState-in-effect warning.
  const [splitRatio, setSplitRatio] = useState(() => {
    if (typeof window === "undefined") return defaultSplitRatio;
    try {
      const saved = window.localStorage.getItem(splitStorageKey);
      if (saved) {
        const parsed = parseFloat(saved);
        if (!isNaN(parsed) && parsed >= 0.2 && parsed <= 0.8) return parsed;
      }
    } catch {
      // localStorage unavailable
    }
    return defaultSplitRatio;
  });
  const [isResizing, setIsResizing] = useState(false);
  // Persist split ratio to localStorage when it changes
  useEffect(() => {
    if (!resizable || isMobile) return;
    try {
      localStorage.setItem(splitStorageKey, String(splitRatio));
    } catch {
      // localStorage unavailable
    }
  }, [splitRatio, splitStorageKey, resizable, isMobile]);

  const handleMouseDown = useCallback(
    (e: React.MouseEvent) => {
      if (!resizable) return;

      e.preventDefault();
      setIsResizing(true);

      const container = (e.target as HTMLElement).parentElement;
      if (!container) return;

      const containerRect = container.getBoundingClientRect();
      const containerSize =
        orientation === "horizontal"
          ? containerRect.width
          : containerRect.height;

      const handleMouseMove = (moveEvent: MouseEvent): void => {
        const currentPos =
          orientation === "horizontal" ? moveEvent.clientX : moveEvent.clientY;
        const containerStart =
          orientation === "horizontal" ? containerRect.left : containerRect.top;

        const newRatio = (currentPos - containerStart) / containerSize;
        const clampedRatio = Math.max(0.2, Math.min(0.8, newRatio));
        setSplitRatio(clampedRatio);
      };

      const handleMouseUp = (): void => {
        setIsResizing(false);
        document.removeEventListener("mousemove", handleMouseMove);
        document.removeEventListener("mouseup", handleMouseUp);
      };

      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
    },
    [resizable, orientation]
  );

  const handleTouchStart = useCallback(
    (e: React.TouchEvent) => {
      if (!resizable) return;

      setIsResizing(true);

      const container = (e.target as HTMLElement).parentElement;
      if (!container) return;

      const containerRect = container.getBoundingClientRect();
      const containerSize =
        orientation === "horizontal"
          ? containerRect.width
          : containerRect.height;

      const handleTouchMove = (moveEvent: TouchEvent): void => {
        const touch = moveEvent.touches[0]!;
        const currentPos =
          orientation === "horizontal" ? touch.clientX : touch.clientY;
        const containerStart =
          orientation === "horizontal" ? containerRect.left : containerRect.top;

        const newRatio = (currentPos - containerStart) / containerSize;
        const clampedRatio = Math.max(0.2, Math.min(0.8, newRatio));
        setSplitRatio(clampedRatio);
      };

      const handleTouchEnd = (): void => {
        setIsResizing(false);
        document.removeEventListener("touchmove", handleTouchMove);
        document.removeEventListener("touchend", handleTouchEnd);
      };

      document.addEventListener("touchmove", handleTouchMove);
      document.addEventListener("touchend", handleTouchEnd);
    },
    [resizable, orientation]
  );

  // Convert children to array
  const childArray = Array.isArray(children) ? children : [children];
  const [firstPanel, secondPanel] = childArray as [
    React.ReactNode,
    React.ReactNode,
  ];

  // Keep the same keyed sections around each editor across orientation changes.
  // Otherwise React remounts Monaco and discards focus, selection and undo history.
  if (isMobile) {
    return (
      <div className="flex min-w-0 flex-col gap-3">
        <section
          key="input"
          id="panel-input"
          aria-label={inputLabel}
          tabIndex={-1}
          className={cn(
            "focus-visible:ring-ring min-w-0 scroll-mt-20 rounded-lg focus-visible:ring-2",
            isGenerator ? "max-h-[60svh] overflow-auto" : "mobile-editor-input"
          )}
        >
          {firstPanel}
        </section>
        <section
          key="output"
          id="panel-output"
          aria-label={outputLabel}
          tabIndex={-1}
          className={cn(
            "focus-visible:ring-ring min-w-0 scroll-mt-20 rounded-lg focus-visible:ring-2",
            interactiveOutput
              ? "h-[max(29rem,58svh)]"
              : isImage
                ? "h-[max(28rem,55svh)]"
                : "h-[clamp(18rem,39svh,26rem)]"
          )}
        >
          {secondPanel}
        </section>
        <button
          type="button"
          className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center gap-1.5 self-start rounded-md px-2 text-sm font-medium"
          onClick={() => jumpToPanel("input")}
        >
          <ArrowUp className="size-4" />
          {t("backToInput")}
        </button>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex h-full min-h-0 gap-2",
        orientation === "horizontal" ? "flex-row" : "flex-col",
        isResizing && "select-none"
      )}
    >
      {/* First Panel (Input) */}
      <section
        key="input"
        aria-label={inputLabel}
        className="min-h-0 min-w-0 overflow-hidden"
        style={{
          [orientation === "horizontal" ? "width" : "height"]:
            `calc(${splitRatio * 100}% - 0.25rem)`,
        }}
      >
        {firstPanel}
      </section>

      {/* Resize Handle */}
      {resizable && (
        <div
          className={cn(
            "panel-resize-handle bg-border/30 hover:bg-border flex-shrink-0 transition-colors",
            orientation === "horizontal"
              ? "w-1 cursor-col-resize"
              : "h-1 cursor-row-resize",
            isResizing && "bg-primary/50"
          )}
          data-orientation={orientation}
          onMouseDown={handleMouseDown}
          onTouchStart={handleTouchStart}
          role="separator"
          aria-orientation={orientation}
          aria-valuenow={Math.round(splitRatio * 100)}
          aria-valuemin={20}
          aria-valuemax={80}
          tabIndex={0}
          aria-label="Resize panels"
          onKeyDown={(e: React.KeyboardEvent) => {
            if (!resizable) return;
            const step = e.shiftKey ? 0.1 : 0.02;
            if (
              (orientation === "horizontal" &&
                (e.key === "ArrowLeft" || e.key === "ArrowRight")) ||
              (orientation === "vertical" &&
                (e.key === "ArrowUp" || e.key === "ArrowDown"))
            ) {
              e.preventDefault();
              const delta =
                e.key === "ArrowRight" || e.key === "ArrowDown" ? step : -step;
              setSplitRatio((prev) =>
                Math.max(0.2, Math.min(0.8, prev + delta))
              );
            }
          }}
        >
          {orientation === "horizontal" ? (
            <GripVertical className="text-muted-foreground h-6 w-6" />
          ) : (
            <GripHorizontal className="text-muted-foreground h-6 w-6" />
          )}
        </div>
      )}

      {/* Second Panel (Output) */}
      <section
        key="output"
        id="panel-output"
        tabIndex={-1}
        aria-label={outputLabel}
        className="min-h-0 min-w-0 flex-1 scroll-mt-20 overflow-hidden"
        style={{
          [orientation === "horizontal" ? "width" : "height"]:
            `calc(${(1 - splitRatio) * 100}% - 0.25rem)`,
        }}
      >
        {secondPanel}
      </section>
    </div>
  );
}
