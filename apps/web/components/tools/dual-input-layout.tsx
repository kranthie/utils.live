"use client";

import {
  useState,
  useCallback,
  useRef,
  useImperativeHandle,
  type Ref,
  type RefObject,
} from "react";
import type { editor } from "monaco-editor";
import { useTranslations } from "next-intl";
import dynamic from "next/dynamic";
import {
  Upload,
  FileText,
  Trash2,
  AlertCircle,
  ArrowLeftRight,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useFullscreenEditor } from "@/components/editor/use-fullscreen-editor";
import { preloadEditor } from "@/components/editor/editor-assets";
import { EditorFallback } from "@/components/editor/editor-fallback";
import { CopyButton } from "@/components/shared/copy-button";
import { useIsMobile } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";
import { formatBytes } from "@/lib/utils";
import "@/styles/editor.css";

// Lazy load Monaco Editor
const CodeEditor = dynamic(
  () => import("@/components/editor/code-editor").then((mod) => mod.CodeEditor),
  {
    loading: () => (
      <EditorFallback value="" placeholder="Loading editor..." readOnly />
    ),
    ssr: false,
  }
);

interface UploadedFile {
  name: string;
  size: number;
}

export type GoToInput = (
  side: "original" | "modified",
  position: { line: number; column: number }
) => void;

interface DualInputLayoutProps {
  navigationRef?: Ref<GoToInput>;
  originalLabel?: string;
  modifiedLabel?: string;
  /**
   * Current value of the original (left) input
   */
  originalValue: string;
  /**
   * Current value of the modified (right) input
   */
  modifiedValue: string;
  /**
   * Callback when the original input changes
   */
  onOriginalChange: (value: string) => void;
  /**
   * Callback when the modified input changes
   */
  onModifiedChange: (value: string) => void;
  /**
   * Language for syntax highlighting
   * @default "plaintext"
   */
  language?: string;
  /**
   * Whether file upload is enabled
   * @default false
   */
  allowFileUpload?: boolean;
  /**
   * Accepted file types (when file upload is enabled)
   */
  acceptedFileTypes?: string[];
  /**
   * Maximum file size in bytes
   * @default 10485760 (10MB)
   */
  maxFileSize?: number;
  /**
   * Whether the panel is disabled
   * @default false
   */
  disabled?: boolean;
  /**
   * Additional CSS classes
   */
  className?: string;
}

/**
 * Input panel for a single side of the dual input layout.
 * Contains its own file upload state, clear, and copy buttons.
 */
function DualInputPanel({
  side,
  editorRef,
  label,
  value,
  onChange,
  language = "plaintext",
  allowFileUpload = false,
  acceptedFileTypes,
  maxFileSize = 10485760,
  disabled = false,
  className,
}: {
  side: "Original" | "Modified";
  editorRef: RefObject<editor.IStandaloneCodeEditor | null>;
  label?: string;
  value: string;
  onChange: (value: string) => void;
  language?: string;
  allowFileUpload?: boolean;
  acceptedFileTypes?: string[];
  maxFileSize?: number;
  disabled?: boolean;
  className?: string;
}): React.ReactElement {
  preloadEditor();
  const t = useTranslations("editor.input");
  const [inputEditor, setInputEditor] =
    useState<editor.IStandaloneCodeEditor | null>(null);
  const { panelProps, toggle, fullscreen } = useFullscreenEditor(
    inputEditor,
    label ?? side
  );
  const fileInputRef = useRef<HTMLInputElement>(null);
  const fieldName = label ?? side.toLowerCase();
  const placeholder = `Enter ${label ?? `${fieldName} text`}...`;
  const [uploadedFile, setUploadedFile] = useState<UploadedFile | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleClear = useCallback(() => {
    onChange("");
    setUploadedFile(null);
    setUploadError(null);
  }, [onChange]);

  const validateFile = useCallback(
    (file: File): string | null => {
      if (file.size > maxFileSize) {
        return `File exceeds maximum size of ${formatBytes(maxFileSize)}`;
      }

      if (acceptedFileTypes && acceptedFileTypes.length > 0) {
        const fileExt = `.${file.name.split(".").pop()?.toLowerCase()}`;
        const isAccepted = acceptedFileTypes.some((type) => {
          if (type.startsWith(".")) {
            return fileExt === type.toLowerCase();
          }
          if (type.endsWith("/*")) {
            return file.type.startsWith(type.replace("/*", "/"));
          }
          return file.type === type;
        });

        if (!isAccepted) {
          return `File type not accepted. Allowed: ${acceptedFileTypes.join(", ")}`;
        }
      }

      return null;
    },
    [maxFileSize, acceptedFileTypes]
  );

  const handleFileInput = useCallback(
    async (file: File) => {
      setUploadError(null);

      const error = validateFile(file);
      if (error) {
        setUploadError(error);
        return;
      }

      try {
        const content = await file.text();
        onChange(content);
        setUploadedFile({ name: file.name, size: file.size });
      } catch {
        setUploadError(t("failedToRead"));
      }
    },
    [validateFile, onChange, t]
  );

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        void handleFileInput(file);
      }
      e.target.value = "";
    },
    [handleFileInput]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);

      if (!allowFileUpload || disabled) return;

      const file = e.dataTransfer.files[0];
      if (file) {
        void handleFileInput(file);
      }
    },
    [allowFileUpload, disabled, handleFileInput]
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      if (allowFileUpload && !disabled) {
        setIsDragging(true);
      }
    },
    [allowFileUpload, disabled]
  );

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  return (
    <div
      {...panelProps}
      className={cn("editor-wrapper relative", className)}
      onDrop={handleDrop}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
    >
      {/* Drag overlay */}
      {isDragging && allowFileUpload && (
        <div className="bg-primary/10 border-primary absolute inset-0 z-50 flex items-center justify-center rounded-lg border-2 border-dashed">
          <div className="text-primary flex flex-col items-center gap-2">
            <Upload className="h-10 w-10" />
            <span className="font-medium">{t("dropFileHere")}</span>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="editor-header">
        <span className="editor-header-title min-w-0 wrap-anywhere">
          {label ?? side}
        </span>
        <div className="editor-header-actions">
          {allowFileUpload && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                className="sr-only"
                accept={acceptedFileTypes?.join(",")}
                onChange={handleFileChange}
                disabled={disabled}
                tabIndex={-1}
                aria-hidden="true"
              />
              <Button
                variant="ghost"
                size="sm"
                className="editor-compact-action gap-1 px-1.5"
                disabled={disabled}
                onClick={() => fileInputRef.current?.click()}
                aria-label={t("uploadButton")}
              >
                <Upload className="editor-action-icon" />
                <span>{t("uploadButton")}</span>
              </Button>
            </>
          )}
          <CopyButton value={value} size="sm" className="w-11" />
          {value && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleClear}
              disabled={disabled}
              className="editor-clear-input text-muted-foreground hover:text-destructive w-11"
              aria-label={`Clear ${fieldName}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          )}
          {toggle}
        </div>
      </div>
      {uploadedFile && (
        <div
          className="text-muted-foreground flex min-w-0 shrink-0 items-center gap-1 border-b px-2 py-1 text-xs"
          aria-live="polite"
        >
          <FileText className="h-3 w-3 shrink-0" />
          <span className="truncate" title={uploadedFile.name}>
            {uploadedFile.name}
          </span>
          <span className="shrink-0">({formatBytes(uploadedFile.size)})</span>
        </div>
      )}
      {uploadError && (
        <div
          role="alert"
          className="editor-error flex shrink-0 items-center gap-1 border-b px-2 py-1 text-xs wrap-anywhere"
        >
          <AlertCircle className="h-3 w-3 shrink-0" />
          {uploadError}
        </div>
      )}

      {/* Editor */}
      <div className="editor-content">
        <CodeEditor
          minHeight="0px"
          fullscreen={fullscreen}
          onMount={(instance) => {
            editorRef.current = instance;
            setInputEditor(instance);
          }}
          value={value}
          onChange={onChange}
          language={language}
          placeholder={
            allowFileUpload
              ? `${placeholder}\n\n${t("dragAndDrop")}`
              : placeholder
          }
          readOnly={disabled}
        />
      </div>
    </div>
  );
}

/**
 * DualInputLayout provides two side-by-side Monaco editors for diff/comparison tools.
 * On desktop, they appear side-by-side with a swap button between them.
 * On mobile, tabs switch between the two labeled inputs.
 */
export function DualInputLayout({
  navigationRef,
  originalLabel,
  modifiedLabel,
  originalValue,
  modifiedValue,
  onOriginalChange,
  onModifiedChange,
  language = "plaintext",
  allowFileUpload = false,
  acceptedFileTypes,
  maxFileSize = 10485760,
  disabled = false,
  className,
}: DualInputLayoutProps): React.ReactElement {
  const isMobile = useIsMobile();
  const [mobileActiveTab, setMobileActiveTab] = useState<
    "original" | "modified"
  >("original");

  const left = useRef<editor.IStandaloneCodeEditor | null>(null);
  const right = useRef<editor.IStandaloneCodeEditor | null>(null);
  useImperativeHandle(
    navigationRef,
    () =>
      (side, { line, column }) => {
        setMobileActiveTab(side);
        // A phone may need to reveal the other panel before Monaco can focus it.
        requestAnimationFrame(() => {
          const instance = (side === "original" ? left : right).current;
          if (!instance?.getModel()) return;
          const position = { lineNumber: line, column };
          instance.setPosition(position);
          instance.revealPositionInCenter(position);
          instance.focus();
          instance.getDomNode()?.scrollIntoView({ block: "nearest" });
        });
      },
    []
  );

  const swapLabel = `Swap ${originalLabel ?? "original"} and ${modifiedLabel ?? "modified"}`;
  const handleSwap = useCallback(() => {
    const tempOriginal = originalValue;
    onOriginalChange(modifiedValue);
    onModifiedChange(tempOriginal);
  }, [originalValue, modifiedValue, onOriginalChange, onModifiedChange]);

  // Keep both editors mounted in stable positions when a phone rotates.
  // Switching between tabs and columns must preserve the active editor and its undo stack.
  const renderPanel = (side: "original" | "modified"): React.ReactElement => {
    const original = side === "original";
    return (
      <div
        key={side}
        id={`dual-panel-${side}`}
        role={isMobile ? "tabpanel" : undefined}
        aria-labelledby={isMobile ? `dual-tab-${side}` : undefined}
        onFocusCapture={() => setMobileActiveTab(side)}
        className={cn(
          "min-h-0 min-w-0 flex-1",
          isMobile && mobileActiveTab !== side && "hidden"
        )}
      >
        <DualInputPanel
          editorRef={original ? left : right}
          side={original ? "Original" : "Modified"}
          label={original ? originalLabel : modifiedLabel}
          value={original ? originalValue : modifiedValue}
          onChange={original ? onOriginalChange : onModifiedChange}
          language={language}
          allowFileUpload={allowFileUpload}
          acceptedFileTypes={acceptedFileTypes}
          maxFileSize={maxFileSize}
          disabled={disabled}
        />
      </div>
    );
  };

  return (
    <div
      className={cn(
        "flex h-full min-h-0 min-w-0",
        isMobile && "flex-col",
        className
      )}
    >
      {/* Keep the controls mounted too, so they stay inert behind the expanded editor. */}
      <div
        className={cn(
          "bg-muted/30 shrink-0 items-center border-b",
          isMobile ? "flex" : "hidden"
        )}
        role="tablist"
        aria-label="Input panels"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mobileActiveTab === "original"}
          id="dual-tab-original"
          aria-controls="dual-panel-original"
          className={cn(
            "min-w-0 flex-1 touch-manipulation px-2 py-3 text-sm font-medium wrap-anywhere transition-colors",
            mobileActiveTab === "original"
              ? "bg-background border-primary text-primary border-b-2"
              : "text-muted-foreground hover:text-foreground"
          )}
          onClick={() => setMobileActiveTab("original")}
        >
          {originalLabel ?? "Original"}
        </button>
        <Button
          variant="ghost"
          size="icon"
          onClick={handleSwap}
          className="mx-1 size-11 shrink-0"
          aria-label={swapLabel}
          disabled={disabled}
        >
          <ArrowLeftRight className="h-4 w-4" />
        </Button>
        <button
          type="button"
          role="tab"
          aria-selected={mobileActiveTab === "modified"}
          id="dual-tab-modified"
          aria-controls="dual-panel-modified"
          className={cn(
            "min-w-0 flex-1 touch-manipulation px-2 py-3 text-sm font-medium wrap-anywhere transition-colors",
            mobileActiveTab === "modified"
              ? "bg-background border-primary text-primary border-b-2"
              : "text-muted-foreground hover:text-foreground"
          )}
          onClick={() => setMobileActiveTab("modified")}
        >
          {modifiedLabel ?? "Modified"}
        </button>
      </div>
      {renderPanel("original")}
      <div
        className={cn(
          "shrink-0 items-center justify-center px-1",
          isMobile ? "hidden" : "flex"
        )}
      >
        <Button
          variant="outline"
          size="icon"
          onClick={handleSwap}
          className="h-8 w-8"
          aria-label={swapLabel}
          disabled={disabled}
        >
          <ArrowLeftRight className="h-4 w-4" />
        </Button>
      </div>
      {renderPanel("modified")}
    </div>
  );
}
