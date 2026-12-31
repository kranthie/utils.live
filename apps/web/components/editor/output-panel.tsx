"use client";

import {
  artworkTools,
  showBackdrop,
  type ArtworkBackdrop,
} from "@/lib/tools/artwork";

import type { DataGrid } from "@utils-live/tools/csv-preview";
import { hasFeedPreview } from "@/lib/tools/feed";
import { imageReports, type ImageAnalysis } from "@/lib/tools/image-workspace";

import type { ValidationOutcome } from "@/lib/tools/standard-result";
import { PlainResult, usePlainResult } from "./plain-result";
import { OutputView } from "./output-view";
import { lazy, Suspense, useMemo, useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { AssetBoundary, AssetNotice } from "./asset-recovery";
import { useFullscreenEditor } from "./use-fullscreen-editor";
import { Button } from "@/components/ui/button";
import { CheckCircle, XCircle, Clock, FileCode, RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { EditorLanguage } from "./editor-language";
import { EditorMetrics } from "./editor-metrics";

import { CopyButton } from "@/components/shared/copy-button";
import { DownloadButton } from "@/components/shared/download-button";
import { LoadingSpinner } from "@/components/display/loading-spinner";
import { EmptyState } from "@/components/display/empty-state";
import { cn } from "@/lib/utils";
import { formatDuration } from "@/lib/utils";

// Never hide a finished result while the editor chunk or workers load.
const LazyResultEditor = lazy(() =>
  import("./code-editor").then((m) => ({ default: m.CodeEditor }))
);
function CodeEditor(
  props: React.ComponentProps<typeof LazyResultEditor>
): React.ReactElement {
  // Keep the selected part above Suspense. The module and the editor itself
  // can finish loading separately, replacing one fallback with the next.
  const fallback = usePlainResult(props.value);
  return (
    <Suspense fallback={fallback}>
      <LazyResultEditor {...props} loading={fallback} />
    </Suspense>
  );
}

// Lazy load specialized renderers
const DiffViewer = dynamic(
  () =>
    import("@/components/renderers/diff-viewer").then((mod) => mod.DiffViewer),
  {
    loading: () => <LoadingSpinner label="Loading diff viewer..." />,
    ssr: false,
  }
);

const JsonExplorer = dynamic(
  () =>
    import("@/components/tools/json-explorer").then((mod) => mod.JsonExplorer),
  {
    loading: () => <LoadingSpinner label="Loading JSON viewer..." />,
    ssr: false,
  }
);

const MarkdownPreview = dynamic(
  () =>
    import("@/components/renderers/markdown-preview").then(
      (mod) => mod.MarkdownPreview
    ),
  {
    loading: () => <LoadingSpinner label="Loading markdown preview..." />,
    ssr: false,
  }
);

const FeedPreview = dynamic(
  () =>
    import("@/components/renderers/feed-preview").then((m) => m.FeedPreview),
  { loading: () => <LoadingSpinner />, ssr: false }
);

const CsvTable = dynamic(
  () => import("@/components/renderers/csv-table").then((m) => m.CsvTable),
  {
    loading: () => <LoadingSpinner label="Loading table..." />,
    ssr: false,
  }
);

const TableViewer = dynamic(
  () =>
    import("@/components/renderers/table-viewer").then(
      (mod) => mod.TableViewer
    ),
  { loading: () => <LoadingSpinner label="Loading table..." />, ssr: false }
);

const ArtworkActions = dynamic(
  () =>
    import("@/components/renderers/artwork-actions").then(
      (m) => m.ArtworkActions
    ),
  { ssr: false }
);
const HtmlPreview = dynamic(
  () =>
    import("@/components/renderers/html-preview").then(
      (mod) => mod.HtmlPreview
    ),
  {
    loading: () => <LoadingSpinner label="Loading HTML preview..." />,
    ssr: false,
  }
);

const MermaidRenderer = dynamic(
  () =>
    import("@/components/renderers/mermaid-renderer").then(
      (mod) => mod.MermaidRenderer
    ),
  { loading: () => <LoadingSpinner label="Loading diagram..." />, ssr: false }
);

const ImageTiles = dynamic(
  () =>
    import("@/components/renderers/image-preview").then((m) => m.ImageTiles),
  { ssr: false }
);
const PictureReport = lazy(() =>
  import("@/components/renderers/picture-report").then((m) => ({
    default: m.PictureReport,
  }))
);

const ImagePreview = dynamic(
  () =>
    import("@/components/renderers/image-preview").then(
      (mod) => mod.ImagePreview
    ),
  {
    loading: () => <LoadingSpinner label="Loading image preview..." />,
    ssr: false,
  }
);

const ColorResult = dynamic(
  () =>
    import("@/components/renderers/color-swatch").then(
      (mod) => mod.ColorResult
    ),
  { loading: () => <LoadingSpinner label="Loading colors..." />, ssr: false }
);

export type OutputRendererType =
  | "code"
  | "diff"
  | "json-tree"
  | "markdown"
  | "table"
  | "html"
  | "image"
  | "color"
  | "color-palette"
  | "diagram";

interface ToolResult<T> {
  sourceInput?: string;
  sourceOptions?: Record<string, unknown>;
  success: boolean;
  data?: T | undefined;
  validation?: ValidationOutcome | undefined;
  error?: {
    code: string;
    message: string;
    details?: {
      line?: number;
      column?: number;
      path?: string;
    };
  };
  metadata?: {
    executionTime: number;
    inputSize: number;
    outputSize: number;
  };
}

// Type for diff output
interface DiffOutput {
  original: string;
  modified: string;
  report?: string;
}

// Type for table output
interface TableOutput {
  columns: Array<{
    key: string;
    header: string;
    type?: "string" | "number" | "boolean" | "date";
    sortable?: boolean;
    filterable?: boolean;
    width?: number;
  }>;
  data: Record<string, unknown>[];
}

// Type for image output
interface ImageOutput {
  src: string;
  alt?: string;
  fileName?: string;
}

interface OutputPanelProps {
  toolId?: string;
  grid?: DataGrid;
  analysis?: ImageAnalysis;
  empty?: ReactNode;
  /** Switching presentation keeps the original report available for copy and download. */
  viewSwitcher?: ReactNode;
  interactiveView?: ReactNode;
  successLabel?: string;
  resultSummary?: ReactNode;
  /**
   * Tool execution result
   */
  result: ToolResult<unknown> | null;
  /**
   * Output renderer type
   * @default "code"
   */
  rendererType?: OutputRendererType;
  /**
   * Language for syntax highlighting (when rendererType is "code")
   * @default "plaintext"
   */
  language?: string;
  /**
   * Whether execution is in progress
   * @default false
   */
  isLoading?: boolean;
  /**
   * Default filename for downloads
   */
  downloadFilename?: string;
  downloadMimeType?: string;
  /**
   * Callback when copy button is clicked
   */
  onCopy?: () => void;
  /**
   * Callback when download button is clicked
   */
  onDownload?: () => void;
  /**
   * Whether the tool runs in auto mode (client-tier)
   * @default false
   */
  isAutoMode?: boolean;
  /**
   * For HTML renderer: whether the sandboxed iframe may run scripts and
   * submit forms. Defaults to false; opt in only for interactive tools.
   */
  htmlPreviewAllowScripts?: boolean;
  /**
   * Additional CSS classes
   */
  className?: string;
}

export function OutputPanel({
  toolId,
  grid,
  analysis,
  empty,
  viewSwitcher,
  interactiveView,
  successLabel,
  resultSummary,
  result,
  rendererType = "code",
  language = "plaintext",
  isLoading = false,
  downloadFilename = "output.txt",
  downloadMimeType,
  onCopy,
  onDownload,
  isAutoMode = false,
  htmlPreviewAllowScripts = false,
  className,
}: OutputPanelProps): React.ReactElement {
  const t = useTranslations("editor.output");
  const shell = useTranslations("tools.shell");
  // The preview and the downloadable source always refer to the same run.
  // Keep a chosen mode through edits, including syntax errors.
  const [source, setSource] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const previewText = useTranslations("editor.preview");
  const { panelProps, toggle, fullscreen } = useFullscreenEditor(
    null,
    t("title"),
    true
  );
  const [rasterScale, setRasterScale] = useState(1);
  const [backdrop, setBackdrop] = useState<ArtworkBackdrop>("grid");
  const feedId = hasFeedPreview(toolId) ? toolId : undefined;
  const pictureReport = !!toolId && imageReports.includes(toolId);
  const tiles = toolId === "image/image-splitter";
  const colors = rendererType === "color" || rendererType === "color-palette";
  const tableText = useTranslations("tools.grid");
  const tableFirst = toolId === "csv/viewer";
  const tabular =
    rendererType === "code" &&
    (tableFirst || language === "csv" || language === "tsv");
  const hasPreview =
    !viewSwitcher &&
    (feedId ||
      tabular ||
      pictureReport ||
      tiles ||
      colors ||
      ["html", "markdown", "diagram", "json-tree"].includes(rendererType));
  const showSource = hasPreview && (tabular && !tableFirst ? !source : source);
  // Get string representation for copy/download
  const outputValue = useMemo(() => {
    if (!result?.success || result.data == null || result.data === "")
      return "";
    if (typeof result.data === "string") return result.data;
    if (rendererType === "diff") {
      const report = (result.data as DiffOutput).report;
      if (typeof report === "string") return report;
    }
    return JSON.stringify(result.data, null, 2);
  }, [rendererType, result]);

  const imageSource =
    typeof result?.data === "string"
      ? result.data
      : (result?.data as ImageOutput | undefined)?.src;
  const hasImage =
    rendererType === "image" &&
    !tiles &&
    !!imageSource?.startsWith("data:image/");

  // Check if output is copyable/downloadable based on renderer type
  const canCopyDownload = useMemo(() => {
    if (!result?.success || result.data == null || result.data === "")
      return false;
    // Images have their own download mechanism
    if (hasImage) return false;
    return true;
  }, [result, hasImage]);

  // UX-021: Accessible status announcements for screen readers
  const assetFailed = result?.error?.code === "ASSET_LOAD_ERROR";
  const statusAnnouncement = useMemo(() => {
    if (isLoading) {
      return t("statusProcessing");
    } else if (result?.validation) {
      const verdict = t(
        result.validation.valid ? "validInput" : "invalidInput"
      );
      return result.validation.diagnostic
        ? verdict + ". " + result.validation.diagnostic
        : verdict;
    } else if (result?.success) {
      if (successLabel) return successLabel;
      const timeStr =
        result.metadata?.executionTime !== undefined
          ? t("statusProcessedIn", {
              time: formatDuration(result.metadata.executionTime),
            })
          : "";
      return `${t("statusComplete")}${timeStr}`;
    } else if (result && !result.success && result.error) {
      // The recovery notice announces itself, without exposing internal URLs.
      if (assetFailed) return "";
      return t("statusFailed", { message: result.error.message });
    }
    return "";
  }, [result, isLoading, t, assetFailed, successLabel]);

  const renderStatus = (): React.ReactElement | null => {
    if (isLoading) {
      return (
        <span className="output-status output-status-loading">
          <Clock className="h-3 w-3" />
          {t("processing")}
        </span>
      );
    }

    if (!result) return null;

    if (result.validation) {
      const { valid } = result.validation;
      const Icon = valid ? CheckCircle : XCircle;
      return (
        <span
          className={cn(
            "output-status",
            valid ? "output-status-success" : "output-status-error"
          )}
        >
          <Icon className="h-3 w-3" />
          {t(valid ? "validInput" : "invalidInput")}
        </span>
      );
    }

    if (result.success) {
      return (
        <span className="output-status output-status-success">
          <CheckCircle className="h-3 w-3" />
          {successLabel ?? t("success")}
          {!successLabel && result.metadata?.executionTime !== undefined && (
            <span className="output-duration text-muted-foreground">
              ({formatDuration(result.metadata.executionTime)})
            </span>
          )}
        </span>
      );
    }

    return (
      <span className="output-status output-status-error">
        <XCircle className="h-3 w-3" />
        {t("error")}
      </span>
    );
  };

  const renderContent = (): ReactNode => {
    // Loading state
    if (isLoading) {
      return (
        <div
          aria-hidden="true"
          className="flex h-full items-center justify-center"
        >
          <LoadingSpinner label={t("processing")} />
        </div>
      );
    }

    // No result yet
    if (!result) {
      if (empty) return empty;
      return (
        <EmptyState
          icon={<FileCode className="text-muted-foreground size-7" />}
          className="h-full overflow-auto px-3"
          title={t("noOutputYet")}
          description={
            isAutoMode ? t("enterInputInstant") : t("enterInputExecute")
          }
          size="default"
        />
      );
    }

    // Error result
    if (assetFailed)
      return (
        <div className="h-full overflow-auto">
          <AssetNotice part="tool" />
        </div>
      );
    if (!result.success && result.error) {
      const { message, code, details } = result.error;
      const location = details?.line
        ? "L" + details.line + (details.column ? ":" + details.column : "")
        : details?.path;
      const diagnostic = [code, location].filter(Boolean).join(" · ");
      return (
        <div className="h-full overflow-auto p-4">
          <div
            role="group"
            aria-label={t("error")}
            className="border-destructive/40 bg-destructive/5 rounded-lg border p-3 wrap-anywhere"
          >
            <p className="editor-error text-sm leading-relaxed font-medium whitespace-pre-wrap">
              {message}
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t pt-2">
              <code className="text-muted-foreground min-w-0 flex-1 text-xs">
                {diagnostic}
              </code>
              <CopyButton
                value={diagnostic + "\n" + message}
                ariaLabel={t("copyError")}
                size="sm"
                className="size-11 p-0 md:size-9"
              />
            </div>
          </div>
        </div>
      );
    }

    // No data
    if (!interactiveView && (result.data == null || result.data === "")) {
      return (
        <EmptyState
          icon={<FileCode className="text-muted-foreground size-7" />}
          title={t("emptyResult")}
          description={t("emptyResultDescription")}
          size="default"
        />
      );
    }

    // Lazy visualizations must not suspend the whole tool. Hiding the
    // input would dispose Monaco and discard the user's caret and undo stack.
    if (interactiveView) {
      return (
        <Suspense fallback={<LoadingSpinner label={t("statusProcessing")} />}>
          {interactiveView}
        </Suspense>
      );
    }

    if (showSource)
      return (
        <CodeEditor
          value={outputValue}
          language={language}
          minHeight="0px"
          readOnly
        />
      );
    if (feedId) return <FeedPreview toolId={feedId} source={outputValue} />;
    if (tabular)
      return (
        <CsvTable
          grid={grid}
          source={outputValue}
          options={result.sourceOptions}
          tsv={language === "tsv"}
        />
      );
    if (pictureReport)
      return (
        <Suspense fallback={<PlainResult value={outputValue} />}>
          <PictureReport
            toolId={toolId}
            report={outputValue}
            analysis={analysis}
          />
        </Suspense>
      );
    if (tiles)
      return (
        <ImageTiles
          report={outputValue}
          columns={Number(result.sourceOptions?.cols ?? 2)}
        />
      );
    // Render based on type
    switch (rendererType) {
      case "code":
        return (
          <CodeEditor
            value={outputValue}
            language={language}
            minHeight="0px"
            readOnly
          />
        );

      case "diff": {
        const diffData = result.data as DiffOutput;
        return (
          <DiffViewer
            original={diffData.original || ""}
            modified={diffData.modified || ""}
            showLineNumbers
            className="h-full"
          />
        );
      }

      case "json-tree":
        return <JsonExplorer source={outputValue} />;

      case "markdown":
        return (
          <div
            role="region"
            aria-label={"Markdown " + shell("previewLabel")}
            tabIndex={0}
            className="focus-visible:ring-ring h-full overflow-auto p-4 focus-visible:ring-2 focus-visible:ring-inset sm:p-6"
          >
            <MarkdownPreview
              content={
                typeof result.data === "string" ? result.data : outputValue
              }
              showCodeCopy
            />
          </div>
        );

      case "table": {
        const tableData = result.data as TableOutput;
        return (
          <div className="h-full overflow-auto p-4">
            <TableViewer
              columns={tableData.columns || []}
              data={tableData.data || []}
              sortable
              filterable
              paginated
              pageSize={10}
              showRowCount
            />
          </div>
        );
      }

      case "html": {
        const preview = (
          <HtmlPreview
            key={refresh}
            fitSvg={downloadFilename.endsWith(".svg")}
            backdrop={showBackdrop(toolId) ? backdrop : undefined}
            content={typeof result.data === "string" ? result.data : ""}
            sandboxed
            allowScripts={htmlPreviewAllowScripts}
            showToolbar={false}
            className="h-full"
          />
        );

        if (
          !toolId ||
          !artworkTools.includes(toolId) ||
          !downloadFilename.endsWith(".svg")
        )
          return preview;
        return (
          <div className="flex h-full min-h-0 flex-col">
            <div className="min-h-0 flex-1">{preview}</div>
            <ArtworkActions
              key={outputValue}
              scale={rasterScale}
              onScaleChange={setRasterScale}
              backdrop={showBackdrop(toolId) ? backdrop : undefined}
              onBackdropChange={setBackdrop}
              source={outputValue}
              filename={downloadFilename}
              toolId={toolId}
              onDownload={onDownload}
            />
          </div>
        );
      }

      case "diagram":
        return (
          <MermaidRenderer
            content={typeof result.data === "string" ? result.data : ""}
            showControls
            className="h-full"
          />
        );

      case "image": {
        if (!hasImage)
          return (
            <CodeEditor value={outputValue} language="plaintext" readOnly />
          );
        const imageData = result.data as ImageOutput | string;
        const src = typeof imageData === "string" ? imageData : imageData.src;
        const alt =
          typeof imageData === "string"
            ? t("title")
            : (imageData.alt ?? t("title"));
        const fileName = toolId?.split("/")[1] ?? "image";
        return (
          <ImagePreview
            src={src}
            alt={alt}
            fileName={fileName}
            analysis={analysis}
            before={
              analysis?.original ??
              (toolId?.startsWith("image/") &&
              toolId !== "image/base64-to-image"
                ? result.sourceInput
                : undefined)
            }
          />
        );
      }

      case "color":
      case "color-palette":
        return (
          <ColorResult
            toolId={toolId ?? ""}
            source={result.sourceInput ?? ""}
            report={outputValue}
          />
        );

      default:
        // Fallback to code renderer
        return (
          <CodeEditor
            value={outputValue}
            language={language}
            minHeight="0px"
            readOnly
          />
        );
    }
  };

  const content = renderContent();
  return (
    <div
      {...panelProps}
      className={cn("editor-wrapper result-panel", className)}
    >
      {/* Header */}
      <div className="editor-header">
        <div className="flex flex-wrap items-center gap-2">
          <span className="editor-header-title">{t("title")}</span>
          {(!result || rendererType === "code") && !isLoading && (
            <EditorLanguage
              language={rendererType === "code" ? language : rendererType}
            />
          )}
          {renderStatus()}
        </div>
        <div className="editor-header-actions">
          {!hasPreview && (canCopyDownload || hasImage || fullscreen) && toggle}
          {canCopyDownload && outputValue && (!tiles || showSource) && (
            <>
              <DownloadButton
                content={outputValue}
                filename={downloadFilename}
                mimeType={downloadMimeType}
                size="sm"
                className="text-muted-foreground w-11 border-transparent bg-transparent"
                onDownload={onDownload}
              />
              <CopyButton
                value={outputValue}
                size="sm"
                label={t("copy")}
                className="editor-copy-output bg-brand text-brand-foreground hover:bg-brand/90 gap-1.5 rounded-lg text-[13px] font-semibold"
                onCopy={onCopy}
              />
            </>
          )}
        </div>
      </div>

      {/* UX-021: Accessible status announcements */}
      <div aria-live="polite" aria-atomic="true" role="status">
        <span className="sr-only">{statusAnnouncement}</span>
      </div>

      {result?.success && !isLoading && resultSummary}
      {viewSwitcher}
      {hasPreview && (canCopyDownload || fullscreen) && (
        <OutputView
          first={
            tabular
              ? tableFirst
                ? tableText("table")
                : shell("sourceLabel")
              : rendererType === "json-tree"
                ? shell("treeView")
                : shell("previewLabel")
          }
          second={
            tabular
              ? tableFirst
                ? shell("textView")
                : tableText("table")
              : colors || pictureReport
                ? shell("reportView")
                : shell("sourceLabel")
          }
          active={source}
          onSelect={setSource}
          detail={
            <div className="ml-auto flex shrink-0 items-center">
              <span
                className="text-muted-foreground mr-1 hidden max-w-24 truncate font-mono text-[11px] min-[355px]:block"
                dir="ltr"
              >
                {downloadFilename.slice(downloadFilename.lastIndexOf("."))}
              </span>
              {rendererType === "html" &&
                !showSource &&
                htmlPreviewAllowScripts && (
                  <Button
                    size="icon"
                    variant="ghost"
                    className="text-muted-foreground size-11 md:size-9"
                    aria-label={previewText("refresh")}
                    title={previewText("refresh")}
                    onClick={() => setRefresh((n) => n + 1)}
                  >
                    <RefreshCw />
                  </Button>
                )}
              {toggle}
            </div>
          }
        />
      )}
      {/* Content */}
      <div className="editor-content">
        <AssetBoundary
          key={
            showSource ? "source" : interactiveView ? "interactive" : "default"
          }
          fallback={
            !result?.success || isLoading ? (
              content
            ) : (
              <div className="flex h-full flex-col overflow-auto">
                <AssetNotice part="view" />
                <div className="min-h-24 flex-1">
                  <PlainResult value={outputValue} />
                </div>
              </div>
            )
          }
        >
          {content}
        </AssetBoundary>
      </div>
      {!interactiveView &&
        ((rendererType === "code" && !hasPreview) || showSource) &&
        canCopyDownload && (
          <EditorMetrics
            value={outputValue}
            bytes={result?.metadata?.outputSize}
          />
        )}
    </div>
  );
}
