"use client";

import { useEffect, useRef, useState } from "react";
import { useTheme } from "next-themes";
import DOMPurify from "dompurify";
import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { PreviewZoom } from "./preview-zoom";
import { Button } from "@/components/ui/button";
import { LoadingSpinner } from "@/components/display/loading-spinner";
import { ErrorDisplay } from "@/components/display/error-display";
import { cn } from "@/lib/utils";

interface MermaidRendererProps {
  /**
   * Mermaid diagram definition
   */
  content: string;
  /**
   * Override the diagram theme. By default it follows the site theme.
   */
  theme?: "default" | "dark" | "forest" | "neutral";
  /**
   * Whether to show zoom controls
   * @default true
   */
  showControls?: boolean;
  /**
   * Additional CSS classes
   */
  className?: string;
}

// Track last initialized theme to avoid unnecessary mermaid.initialize() calls
let lastInitializedTheme: string | null = null;

export function MermaidRenderer({
  content,
  theme: diagramTheme,
  showControls = true,
  className,
}: MermaidRendererProps): React.ReactElement {
  const { resolvedTheme } = useTheme();
  const theme = diagramTheme ?? (resolvedTheme === "dark" ? "dark" : "default");
  const containerRef = useRef<HTMLDivElement>(null);
  const [svg, setSvg] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [zoom, setZoom] = useState<number>();
  const [size, setSize] = useState<{
    width: number;
    height: number;
    fit: number;
  }>();
  const actions = useTranslations("common.actions");

  useEffect(() => {
    let mounted = true;

    const renderDiagram = async (): Promise<void> => {
      if (!content.trim()) {
        setSvg("");
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setError(null);

      try {
        // Dynamically import mermaid to reduce initial bundle size
        const mermaid = (await import("mermaid")).default;

        // Only re-initialize when theme changes (not on every content change)
        if (lastInitializedTheme !== theme) {
          mermaid.initialize({
            startOnLoad: false,
            theme,
            // Keep labels as SVG text. The SVG-only sanitizer removes
            // foreignObject elements along with any HTML inside them.
            htmlLabels: false,
            ...(theme === "dark" && {
              themeVariables: { edgeLabelBackground: "#30384a" },
            }),
            securityLevel: "strict",
            fontFamily: "inherit",
          });
          lastInitializedTheme = theme;
        }

        // Generate unique ID for this render
        const id = `mermaid-${Date.now()}-${Math.random().toString(36).slice(2)}`;

        const { svg: renderedSvg } = await mermaid.render(id, content);

        if (mounted) {
          const sanitizedSvg = DOMPurify.sanitize(renderedSvg, {
            USE_PROFILES: { svg: true, svgFilters: true },
          });
          setSvg(sanitizedSvg);
          setError(null);
        }
      } catch (err) {
        if (mounted) {
          setError(
            err instanceof Error ? err.message : "Failed to render diagram"
          );
          setSvg("");
        }
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    void renderDiagram();

    return (): void => {
      mounted = false;
    };
  }, [content, theme]);

  useEffect(() => {
    const frame = containerRef.current;
    const box = frame?.querySelector("svg")?.viewBox.baseVal;
    if (!frame || !box?.width || !box.height || isLoading) return;
    const { width, height } = box;
    // Use the sanitized diagram's own aspect ratio and the available pane,
    // including when switching orientation or expanding the output.
    const observer = new ResizeObserver(([entry]) => {
      if (!entry) return;
      const area = entry.contentRect;
      const fit = Math.min(area.width / width, area.height / height, 2);
      if (fit > 0) setSize({ width, height, fit });
    });
    observer.observe(frame);
    return () => observer.disconnect();
  }, [svg, isLoading]);

  const handleDownload = (): void => {
    if (!svg) return;

    // Create SVG blob and download
    const blob = new Blob([svg], { type: "image/svg+xml" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "diagram.svg";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (isLoading) {
    return (
      <div
        className={cn(
          "flex min-h-[200px] items-center justify-center",
          className
        )}
      >
        <LoadingSpinner size="default" label="Rendering diagram..." />
      </div>
    );
  }

  if (error) {
    return (
      <div className={cn("p-4", className)}>
        <ErrorDisplay title="Diagram Error" message={error} />
      </div>
    );
  }

  if (!svg) {
    return (
      <div
        className={cn(
          "text-muted-foreground flex min-h-[200px] items-center justify-center",
          className
        )}
      >
        No diagram to display
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col", className)}>
      {/* Controls */}
      {showControls && (
        <div className="flex shrink-0 flex-wrap items-center gap-1 border-b px-2 py-0.5">
          <PreviewZoom fit={size?.fit ?? 1} zoom={zoom} setZoom={setZoom} />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="ml-auto gap-1.5 px-2"
            onClick={handleDownload}
            aria-label={actions("download") + " SVG"}
            title={actions("download") + " SVG"}
          >
            <Download aria-hidden="true" />
            SVG
          </Button>
        </div>
      )}

      {/* Diagram */}
      <div
        ref={containerRef}
        role="region"
        aria-label="Diagram viewport"
        tabIndex={0}
        className="bg-canvas focus-visible:ring-ring min-h-0 flex-1 overflow-auto p-4 focus-visible:ring-2 focus-visible:outline-none focus-visible:ring-inset"
      >
        <div className="flex min-h-full w-max min-w-full items-center justify-center">
          <div
            className="mermaid-stage shrink-0 [&_svg]:block [&_svg]:h-full! [&_svg]:w-full! [&_svg]:max-w-none!"
            style={
              size && {
                width: size.width * (zoom ?? size.fit),
                height: size.height * (zoom ?? size.fit),
              }
            }
            role="img"
            aria-label="Mermaid diagram"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        </div>
      </div>
    </div>
  );
}
