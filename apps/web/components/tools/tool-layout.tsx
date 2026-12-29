"use client";

import { useState, useEffect, type ReactNode, type CSSProperties } from "react";
import { useTranslations } from "next-intl";
import { ArrowUp, GripVertical, GripHorizontal } from "lucide-react";
import type { ToolTierValue } from "@utils-live/tools/constants";
import { useHydrated } from "@/hooks/use-hydrated";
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
  orientation = "horizontal",
  defaultSplitRatio = 0.5,
  resizable = true,
  inputLabel = "Input",
  outputLabel = "Output",
  isGenerator = false,
  isImage = false,
  interactiveOutput = false,
}: ToolLayoutProps): React.ReactElement {
  const t = useTranslations("tools.shell");
  const ready = useHydrated();

  // Only desktop has a draggable split. Never read a "vertical" preference
  // just because the server doesn't know the width of the viewport.
  const splitStorageKey = `utils.live:panel-split:${tool.id}:${orientation}`;
  const [storedRatio] = useState(() => {
    if (typeof window === "undefined" || !resizable) return defaultSplitRatio;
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
  const [requestedRatio, setSplitRatio] = useState<number>();
  const splitRatio =
    requestedRatio ?? (ready ? storedRatio : defaultSplitRatio);
  useEffect(() => {
    if (requestedRatio === undefined || !resizable) return;
    try {
      window.localStorage.setItem(splitStorageKey, String(requestedRatio));
    } catch {
      // The split stays usable when storage is unavailable.
    }
  }, [requestedRatio, splitStorageKey, resizable]);

  // Capture the pointer on the separator, including presses on its grip SVG.
  // Pointer capture also handles touch, cancellation and release outside the panel.
  function resize(event: React.PointerEvent<HTMLDivElement>): void {
    const handle = event.currentTarget;
    if (!handle.hasPointerCapture(event.pointerId)) return;
    const bounds = handle.parentElement?.getBoundingClientRect();
    if (!bounds) return;
    const position =
      orientation === "horizontal"
        ? (event.clientX - bounds.left) / bounds.width
        : (event.clientY - bounds.top) / bounds.height;
    setSplitRatio(Math.max(0.2, Math.min(0.8, position)));
  }

  // Convert children to array
  const childArray = Array.isArray(children) ? children : [children];
  const [firstPanel, secondPanel] = childArray as [
    React.ReactNode,
    React.ReactNode,
  ];

  // One set of editors for the static export, hydration and rotation. CSS owns
  // the breakpoint so focus, selection and undo survive a change in layout.
  return (
    <div
      className={cn(
        "flex min-h-0 min-w-0 flex-col gap-3 md:h-full md:gap-2",
        orientation === "horizontal" && "md:flex-row",
        isResizing && "select-none"
      )}
      style={
        {
          "--panel-size": `calc(${splitRatio * 100}% - ${resizable ? 0.75 : 0.25}rem)`,
        } as CSSProperties
      }
    >
      <section
        id="panel-input"
        tabIndex={-1}
        aria-label={inputLabel}
        className={cn(
          "max-md:focus-visible:ring-ring min-w-0 scroll-mt-20 max-md:rounded-lg max-md:focus-visible:ring-2 md:min-h-0 md:overflow-hidden",
          isGenerator
            ? "max-md:max-h-[60svh] max-md:overflow-auto"
            : "mobile-editor-input",
          orientation === "horizontal"
            ? "md:w-(--panel-size)"
            : "md:h-(--panel-size)"
        )}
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
          onPointerDown={(event) => {
            if (!event.isPrimary || event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            setIsResizing(true);
          }}
          onPointerMove={resize}
          onLostPointerCapture={() => setIsResizing(false)}
          onDoubleClick={() => setSplitRatio(defaultSplitRatio)}
          role="separator"
          aria-orientation={
            orientation === "horizontal" ? "vertical" : "horizontal"
          }
          aria-valuenow={Math.round(splitRatio * 100)}
          aria-valuemin={20}
          aria-valuemax={80}
          tabIndex={0}
          aria-label="Resize panels"
          onKeyDown={(e: React.KeyboardEvent) => {
            if (!resizable) return;
            if (e.key === "Home" || e.key === "End" || e.key === "Enter") {
              e.preventDefault();
              setSplitRatio(
                e.key === "Enter"
                  ? defaultSplitRatio
                  : e.key === "Home"
                    ? 0.2
                    : 0.8
              );
              return;
            }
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
                Math.max(0.2, Math.min(0.8, (prev ?? splitRatio) + delta))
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

      <section
        id="panel-output"
        tabIndex={-1}
        aria-label={outputLabel}
        className={cn(
          "max-md:focus-visible:ring-ring min-w-0 scroll-mt-20 max-md:rounded-lg max-md:focus-visible:ring-2 md:min-h-0 md:flex-1 md:overflow-hidden",
          interactiveOutput
            ? "max-md:h-[max(29rem,58svh)]"
            : isImage
              ? "max-md:h-[max(28rem,55svh)]"
              : "max-md:h-[clamp(18rem,39svh,26rem)]"
        )}
      >
        {secondPanel}
      </section>
      <button
        type="button"
        className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center gap-1.5 self-start rounded-md px-2 text-sm font-medium md:hidden"
        onClick={() => jumpToPanel("input")}
      >
        <ArrowUp className="size-4" />
        {t("backToInput")}
      </button>
    </div>
  );
}
