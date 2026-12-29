"use client";

import { useState, useCallback, useImperativeHandle, type Ref } from "react";
import { flushSync } from "react-dom";
import type { editor } from "monaco-editor";
import { useTranslations } from "next-intl";
import { usePairedMatches } from "./use-paired-matches";
import { ArrowLeftRight, Search } from "lucide-react";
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
  const [left, setLeft] = useState<editor.IStandaloneCodeEditor | null>(null);
  const [right, setRight] = useState<editor.IStandaloneCodeEditor | null>(null);
  const match = usePairedMatches(left, right, revision + swaps);
  const view = useTranslations("editor.view");
  useImperativeHandle(
    navigationRef,
    () =>
      (side, { line, column }) => {
        setMobileActiveTab(side);
        // A phone may need to reveal the other panel before Monaco can focus it.
        requestAnimationFrame(() => {
          const instance = side === "original" ? left : right;
          if (!instance?.getModel()) return;
          const position = { lineNumber: line, column };
          instance.setPosition(position);
          instance.revealPositionInCenter(position);
          instance.focus();
          instance.getDomNode()?.scrollIntoView({ block: "nearest" });
        });
      },
    [left, right]
  );

  const matchLabel = match
    ? view("firstMatch", {
        panel:
          match.side === "original"
            ? (originalLabel ?? "Original")
            : (modifiedLabel ?? "Modified"),
        count: match.count,
      })
    : "";

  function showMatch(): void {
    if (!match) return;
    const instance = match.side === "original" ? left : right;
    if (!instance?.getModel()) return;
    // Reveal the selected phone tab before focusing. Keep focus within this
    // user gesture and let rapid follow-up typing reach the intended input.
    if (isMobile) flushSync(() => setMobileActiveTab(match.side));
    else setMobileActiveTab(match.side);
    instance.setSelection(match.first);
    instance.revealRangeInCenterIfOutsideViewport(match.first);
    instance.focus();
    instance.getDomNode()?.scrollIntoView({ block: "nearest" });
  }

  const findMatch = match && (
    <Button
      type="button"
      variant="ghost"
      className="text-primary bg-primary/10 hover:bg-primary/15 hover:text-primary flex size-11 shrink-0 flex-col gap-0.5 rounded-lg p-0 text-xs leading-none tabular-nums md:absolute md:top-[calc(50%+1.5rem)] md:h-10 md:w-9"
      onClick={showMatch}
      aria-label={matchLabel}
      title={matchLabel}
    >
      <Search className="size-4" aria-hidden />
      {match.count}
    </Button>
  );

  // Each tab gives up 22 pixels to the 44-pixel match button. Keep its
  // available text width stable so long labels do not add an extra line.
  const tabPadding = match ? "px-1" : "px-[15px]";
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
          mobileActiveTab !== side && "max-md:hidden"
        )}
      >
        <InputPanel
          onPairedEditorChange={original ? setLeft : setRight}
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
      className={cn("flex h-full min-h-0 min-w-0 max-md:flex-col", className)}
    >
      <span className="sr-only" aria-live="polite">
        {matchLabel}
      </span>
      {/* Keep the controls mounted too, so they stay inert behind the expanded editor. */}
      <div className="bg-muted/30 flex shrink-0 items-center border-b md:hidden">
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
              "relative min-h-11 min-w-0 flex-1 touch-manipulation border-b-2 py-3 text-[13px] leading-[18px] font-medium wrap-anywhere transition-colors sm:text-sm",
              tabPadding,
              mobileActiveTab === "original"
                ? "bg-background border-primary text-primary"
                : "text-muted-foreground hover:text-foreground border-transparent"
            )}
            onClick={() => setMobileActiveTab("original")}
          >
            {originalLabel ?? "Original"}
            {originalValue && (
              <span
                aria-hidden="true"
                className="bg-primary absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full"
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
              "relative min-h-11 min-w-0 flex-1 touch-manipulation border-b-2 py-3 text-[13px] leading-[18px] font-medium wrap-anywhere transition-colors sm:text-sm",
              tabPadding,
              mobileActiveTab === "modified"
                ? "bg-background border-primary text-primary"
                : "text-muted-foreground hover:text-foreground border-transparent"
            )}
            onClick={() => setMobileActiveTab("modified")}
          >
            {modifiedLabel ?? "Modified"}
            {modifiedValue && (
              <span
                aria-hidden="true"
                className="bg-primary absolute bottom-1 left-1/2 size-1 -translate-x-1/2 rounded-full"
              />
            )}
          </button>
        </div>
        {findMatch}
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
      <div className="relative hidden shrink-0 items-center justify-center px-1 md:flex">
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
        {findMatch}
      </div>
      {renderPanel("modified")}
    </div>
  );
}
