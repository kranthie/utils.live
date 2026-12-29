"use client";

import { useCallback, useRef, useState, useLayoutEffect } from "react";
import dynamic from "next/dynamic";
import { AssetBoundary, AssetNotice } from "./asset-recovery";
import type { editor } from "monaco-editor";
import type { SourceDiagnostic } from "@/lib/tools/standard-result";
import {
  Upload,
  FileText,
  Trash2,
  AlertCircle,
  BookOpen,
  ClipboardPaste,
  Search,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useHydrated } from "@/hooks/use-hydrated";
import { Button } from "@/components/ui/button";
import { useFullscreenEditor } from "./use-fullscreen-editor";
import { EditorLanguage } from "./editor-language";
import { EditorMetrics } from "./editor-metrics";
import { preloadEditor } from "@/components/editor/editor-assets";
import { EditorFallback } from "./editor-fallback";
import { CopyButton } from "@/components/shared/copy-button";
import { cn } from "@/lib/utils";
import { formatBytes } from "@/lib/utils";

// Lazy load Monaco Editor
const CodeEditor = dynamic(
  () => import("./code-editor").then((mod) => mod.CodeEditor),
  {
    loading: () => (
      <EditorFallback value="" placeholder="Loading editor..." readOnly />
    ),
    ssr: false,
  }
);

interface InputPanelProps {
  label?: string;
  clearLabel?: string;
  onPairedEditorChange?: (
    instance: editor.IStandaloneCodeEditor | null
  ) => void;
  modeSwitch?: React.ReactNode;
  sampleRevision?: number;
  extraControls?: (replace: (value: string) => void) => React.ReactNode;
  inputSize?: number | undefined;
  sourceDiagnostics?: SourceDiagnostic[] | undefined;
  /**
   * Current input value
   */
  value: string;
  /**
   * Callback when input changes
   */
  onChange: (value: string) => void;
  /**
   * Language for syntax highlighting
   * @default "plaintext"
   */
  language?: string;
  /**
   * Placeholder text
   */
  placeholder?: string;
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
   * Callback when a file is uploaded
   */
  onFileUpload?: (content: string, filename: string) => void;
  /**
   * Whether the panel is disabled
   * @default false
   */
  disabled?: boolean;
  /**
   * Sample data to load into the editor when the "Sample" button is clicked.
   * When provided, shows a "Sample" button in the toolbar.
   */
  sampleData?: string;
  onLoadSample?: (() => void) | undefined;
  fileAsDataUrl?: boolean;
  clearOnFileSelection?: boolean;
  /**
   * Additional CSS classes
   */
  className?: string;
}

export function InputPanel({
  label,
  clearLabel,
  onPairedEditorChange,
  modeSwitch,
  inputSize,
  value,
  onChange,
  language = "plaintext",
  placeholder = "Enter your input here...",
  allowFileUpload = false,
  acceptedFileTypes,
  maxFileSize = 10485760,
  onFileUpload,
  disabled = false,
  sampleData,
  sampleRevision = 0,
  extraControls,
  onLoadSample,
  fileAsDataUrl = false,
  clearOnFileSelection = false,
  sourceDiagnostics,
  className,
}: InputPanelProps): React.ReactElement {
  preloadEditor();
  const t = useTranslations("editor.input");
  const view = useTranslations("editor.view");
  const ready = useHydrated();
  const [inputEditor, setInputEditor] =
    useState<editor.IStandaloneCodeEditor | null>(null);
  const { panelProps, toggle, fullscreen } = useFullscreenEditor(
    inputEditor,
    label ?? t("title")
  );
  const readSequence = useRef(0);
  useLayoutEffect(() => {
    if (!onPairedEditorChange) return;
    onPairedEditorChange(inputEditor);
    return () => onPairedEditorChange(null);
  }, [onPairedEditorChange, inputEditor]);
  useLayoutEffect(() => {
    // Even an empty replacement or swapping two equal strings cancels
    // an outstanding file/clipboard read in this panel.
    readSequence.current++;
  }, [sampleRevision]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploadedFile, setUploadedFile] = useState<{
    name: string;
    size: number;
  } | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const [fileRevision, setFileRevision] = useState(sampleRevision);
  // Only clear file metadata after a replacement has actually been applied.
  if (fileRevision !== sampleRevision) {
    setFileRevision(sampleRevision);
    setUploadedFile(null);
    setUploadError(null);
  }
  // A permission prompt can outlive a keystroke, a sample, or an entire tool.
  // A new file may intentionally clear the field before its read completes.
  useLayoutEffect(() => {
    if (value) readSequence.current++;
  }, [value]);
  useLayoutEffect(
    () => () => {
      readSequence.current++;
    },
    []
  );

  const handleEditorChange = useCallback(
    (next: string) => {
      readSequence.current++;
      setUploadedFile(null);
      setUploadError(null);
      onChange(next);
    },
    [onChange]
  );

  const paste = async (): Promise<void> => {
    if (value || disabled) return;
    const sequence = ++readSequence.current;
    try {
      const text = await navigator.clipboard.readText();
      if (sequence !== readSequence.current) return;
      if (text.length === 0) throw new Error("empty");
      handleEditorChange(text);
      inputEditor?.focus();
    } catch {
      if (sequence !== readSequence.current) return;
      setUploadError(view("failed"));
      inputEditor?.focus();
    }
  };

  const handleClear = useCallback(() => {
    readSequence.current++;
    onChange("");
    setUploadedFile(null);
    setUploadError(null);
  }, [onChange]);

  const handleLoadSample = useCallback(() => {
    if (sampleData) {
      readSequence.current++;
      if (onLoadSample) return onLoadSample();
      onChange(sampleData);
      setUploadedFile(null);
      setUploadError(null);
    }
  }, [sampleData, onChange, onLoadSample]);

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
      const sequence = ++readSequence.current;
      if (clearOnFileSelection) {
        onChange("");
        setUploadedFile(null);
      }
      setUploadError(null);

      const error = validateFile(file);
      if (error) {
        setUploadError(error);
        return;
      }

      try {
        const content = fileAsDataUrl
          ? await new Promise<string>((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () =>
                typeof reader.result === "string"
                  ? resolve(reader.result)
                  : reject(new Error("Unexpected file contents"));
              reader.onerror = () =>
                reject(
                  new Error(reader.error?.message ?? "Unable to read file")
                );
              reader.readAsDataURL(file);
            })
          : await file.text();
        if (sequence !== readSequence.current) return;
        onChange(content);
        setUploadedFile({ name: file.name, size: file.size });
        onFileUpload?.(content, file.name);
      } catch (err) {
        if (sequence !== readSequence.current) return;
        setUploadError(t("failedToRead"));
        console.error("Failed to read file:", err);
      }
    },
    [
      validateFile,
      onChange,
      onFileUpload,
      fileAsDataUrl,
      clearOnFileSelection,
      t,
    ]
  );

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (file) {
        void handleFileInput(file);
      }
      // Reset input so the same file can be selected again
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
        {!fullscreen && modeSwitch ? (
          modeSwitch
        ) : (
          <>
            <span className="editor-header-title min-w-0 wrap-anywhere">
              {label ?? t("title")}
            </span>
            <EditorLanguage language={language} />
          </>
        )}
        <div className="editor-header-actions">
          {!value && !fileAsDataUrl && (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={disabled || !ready}
              onClick={() => void paste()}
              className="editor-paste editor-compact-action gap-1.5 px-1.5"
              aria-label={view("paste")}
              title={view("paste")}
            >
              <ClipboardPaste aria-hidden="true" />
              <span>{view("paste")}</span>
            </Button>
          )}
          {sampleData && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleLoadSample}
              disabled={disabled || !ready}
              className="editor-compact-action text-muted-foreground hover:text-foreground gap-1 px-1.5"
              aria-label={t("loadSampleAriaLabel")}
              title={t("loadSampleAriaLabel")}
            >
              <BookOpen className="editor-action-icon" />
              <span>{t("sampleButton")}</span>
            </Button>
          )}
          {allowFileUpload && (
            <>
              <input
                ref={fileInputRef}
                type="file"
                className="sr-only"
                accept={acceptedFileTypes?.join(",")}
                onChange={handleFileChange}
                disabled={disabled || !ready}
                tabIndex={-1}
                aria-hidden="true"
              />
              <Button
                variant="ghost"
                size="sm"
                className="editor-compact-action editor-upload-action gap-1 px-1.5"
                disabled={disabled || !ready}
                onClick={() => fileInputRef.current?.click()}
                aria-label={t("uploadButton")}
                title={t("uploadButton")}
              >
                <Upload className="editor-action-icon" />
                <span>{t("uploadButton")}</span>
              </Button>
            </>
          )}
          {value && (
            <>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="editor-find hidden w-11"
                title={view("find")}
                aria-label={view("find")}
                disabled={!inputEditor}
                onClick={() => {
                  inputEditor?.focus();
                  void inputEditor?.getAction("actions.find")?.run();
                }}
              >
                <Search aria-hidden="true" />
              </Button>
              <CopyButton value={value} size="sm" className="w-11" />
              <Button
                variant="ghost"
                size="sm"
                onClick={handleClear}
                disabled={disabled}
                className="editor-clear-input text-muted-foreground hover:text-destructive w-11"
                aria-label={clearLabel ?? t("clearAriaLabel")}
                title={clearLabel ?? t("clearAriaLabel")}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
          {toggle}
        </div>
      </div>

      {uploadedFile && (
        <div
          className="text-muted-foreground flex shrink-0 items-center gap-1 border-b px-2 py-1 text-xs"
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

      {sourceDiagnostics && sourceDiagnostics.length > 0 && (
        <ul className="border-border max-h-28 shrink-0 overflow-y-auto border-b px-3 py-1">
          {sourceDiagnostics.map(({ line, column, message }, index) => (
            <li key={index}>
              <button
                type="button"
                disabled={!inputEditor}
                className="editor-error hover:bg-muted w-full rounded px-1 py-1.5 text-left text-sm underline underline-offset-2"
                onClick={() => {
                  const position = { lineNumber: line, column };
                  inputEditor?.setPosition(position);
                  inputEditor?.revealPositionInCenterIfOutsideViewport(
                    position
                  );
                  inputEditor?.focus();
                }}
              >
                {t("goToProblem", { line, column, message })}
              </button>
            </li>
          ))}
        </ul>
      )}

      {/* Editor */}
      <div className="editor-content">
        <AssetBoundary
          fallback={
            <div className="flex h-full flex-col overflow-auto">
              <AssetNotice part="editor" />
              <textarea
                aria-label={label ?? t("title")}
                className="bg-canvas text-foreground min-h-24 w-full flex-1 resize-none p-3 font-mono text-base md:text-sm"
                value={value}
                onChange={(event) =>
                  handleEditorChange(event.currentTarget.value)
                }
                placeholder={placeholder}
                readOnly={disabled}
                spellCheck={false}
                autoCapitalize="off"
                autoComplete="off"
                autoCorrect="off"
              />
            </div>
          }
        >
          <CodeEditor
            minHeight="0px"
            paired={Boolean(onPairedEditorChange)}
            onMount={setInputEditor}
            fullscreen={fullscreen}
            value={value}
            onChange={handleEditorChange}
            language={language}
            placeholder={
              allowFileUpload
                ? `${placeholder}\n\n${t("dragAndDrop")}`
                : placeholder
            }
            readOnly={disabled}
          />
        </AssetBoundary>
      </div>
      {!fullscreen && extraControls?.(handleEditorChange)}
      {!fullscreen && !fileAsDataUrl && (
        <EditorMetrics value={value} bytes={inputSize} />
      )}
    </div>
  );
}
