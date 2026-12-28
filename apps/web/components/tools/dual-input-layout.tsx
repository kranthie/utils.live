"use client";

import {
  useState,
  useCallback,
  useRef,
  useImperativeHandle,
  type Ref,
} from "react";
import type { editor } from "monaco-editor";
import { useTranslations } from "next-intl";
import { ArrowLeftRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { InputPanel } from "@/components/editor/input-panel";
import { useIsMobile } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";

export type GoToInput = (
  side: "original" | "modified",
  position: { line: number; column: number }
) => void;

interface DualInputLayoutProps {
  navigationRef?: Ref<GoToInput>;
  revision?: number;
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
 * DualInputLayout provides two side-by-side Monaco editors for diff/comparison tools.
 * On desktop, they appear side-by-side with a swap button between them.
 * On mobile, tabs switch between the two labeled inputs.
 */
export function DualInputLayout({
  navigationRef,
  revision = 0,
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

  const [swaps, setSwaps] = useState(0);
  const actions = useTranslations("common.actions");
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
    setSwaps((n) => n + 1);
    const tempOriginal = originalValue;
    onOriginalChange(modifiedValue);
    onModifiedChange(tempOriginal);
  }, [originalValue, modifiedValue, onOriginalChange, onModifiedChange]);

  function switchInput(e: React.KeyboardEvent): void {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const active =
      e.key === "Home"
        ? "original"
        : e.key === "End"
          ? "modified"
          : mobileActiveTab === "original"
            ? "modified"
            : "original";
    setMobileActiveTab(active);
    document.getElementById("dual-tab-" + active)?.focus();
  }

  // Keep both editors mounted in stable positions when a phone rotates.
  // Switching between tabs and columns must preserve the active editor and its undo stack.
  const renderPanel = (side: "original" | "modified"): React.ReactElement => {
    const original = side === "original";
    const label = original ? originalLabel : modifiedLabel;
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
        <InputPanel
          editorRef={original ? left : right}
          sampleRevision={revision + swaps}
          label={label ?? (original ? "Original" : "Modified")}
          clearLabel={actions("clear") + " " + (label ?? side)}
          placeholder={"Enter " + (label ?? side + " text") + "..."}
          clearOnFileSelection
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
      >
        <div
          role="tablist"
          aria-label="Input panels"
          className="flex min-w-0 flex-1 items-stretch"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileActiveTab === "original"}
            id="dual-tab-original"
            tabIndex={mobileActiveTab === "original" ? 0 : -1}
            onKeyDown={switchInput}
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
            {originalValue && (
              <span
                aria-hidden="true"
                className="bg-primary ml-1.5 inline-block size-1.5 rounded-full align-middle"
              />
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileActiveTab === "modified"}
            id="dual-tab-modified"
            tabIndex={mobileActiveTab === "modified" ? 0 : -1}
            onKeyDown={switchInput}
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
            {modifiedValue && (
              <span
                aria-hidden="true"
                className="bg-primary ml-1.5 inline-block size-1.5 rounded-full align-middle"
              />
            )}
          </button>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={handleSwap}
          className="mx-1 size-11 shrink-0"
          aria-label={swapLabel}
          title={swapLabel}
          disabled={disabled}
        >
          <ArrowLeftRight className="h-4 w-4" />
        </Button>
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
          title={swapLabel}
          disabled={disabled}
        >
          <ArrowLeftRight className="h-4 w-4" />
        </Button>
      </div>
      {renderPanel("modified")}
    </div>
  );
}
