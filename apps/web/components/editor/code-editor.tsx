"use client";

import { useRef, useCallback, useMemo, useState } from "react";
import Editor, { type OnMount, type OnChange } from "@monaco-editor/react";
import type { editor } from "monaco-editor";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import "@/styles/editor.css";

type MonacoInstance = Parameters<OnMount>[1];

interface CodeEditorProps {
  /**
   * The current value of the editor
   */
  value: string;
  /**
   * Callback when the value changes
   */
  onChange?: (value: string) => void;
  /**
   * The language for syntax highlighting
   * @default "plaintext"
   */
  language?: string;
  /**
   * Placeholder text shown when editor is empty
   */
  placeholder?: string;
  /**
   * Whether the editor is read-only
   * @default false
   */
  readOnly?: boolean;
  /**
   * Whether to show line numbers
   * @default true
   */
  lineNumbers?: boolean;
  /**
   * Whether to show the minimap
   * @default false
   */
  minimap?: boolean;
  /**
   * Word wrap mode
   * @default "on"
   */
  wordWrap?: "on" | "off" | "wordWrapColumn" | "bounded";
  /**
   * Font size in pixels
   * @default 14
   */
  fontSize?: number;
  /**
   * Tab size
   * @default 2
   */
  tabSize?: number;
  /**
   * Minimum height of the editor
   * @default "200px"
   */
  minHeight?: string;
  /**
   * Additional CSS classes
   */
  className?: string;
  /**
   * Callback when editor mounts
   */
  onMount?: OnMount;
}

export function CodeEditor({
  value,
  onChange,
  language = "plaintext",
  placeholder,
  readOnly = false,
  lineNumbers = true,
  minimap = false,
  wordWrap = "on",
  fontSize = 14,
  tabSize = 2,
  minHeight = "200px",
  className,
  onMount,
}: CodeEditorProps): React.ReactElement {
  const { resolvedTheme } = useTheme();
  const t = useTranslations("editor.keyboard");
  const [shortcut, setShortcut] = useState("Ctrl+M");
  const tabHint = t("tabHint", { shortcut });
  const editorRef = useRef<editor.IStandaloneCodeEditor | null>(null);

  const handleEditorDidMount: OnMount = useCallback(
    (
      editorInstance: editor.IStandaloneCodeEditor,
      monaco: MonacoInstance
    ): void => {
      editorRef.current = editorInstance;
      if (/Macintosh|Mac OS X/i.test(navigator.userAgent)) {
        setShortcut("Control+Shift+M");
      }

      // Configure editor
      editorInstance.updateOptions({
        scrollBeyondLastLine: false,
        automaticLayout: true,
        scrollbar: {
          alwaysConsumeMouseWheel: false,
          vertical: "auto",
          horizontal: "auto",
          useShadows: false,
          verticalScrollbarSize: 10,
          horizontalScrollbarSize: 10,
        },
      });

      // Add keyboard shortcuts — use monaco instance to avoid importing KeyMod/KeyCode at module level
      editorInstance.addCommand(
        // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access -- monaco type not fully resolved by ts-eslint
        monaco.KeyMod.CtrlCmd | monaco.KeyCode.KeyA,
        (): void => {
          editorInstance.setSelection({
            startLineNumber: 1,
            startColumn: 1,
            endLineNumber: editorInstance.getModel()?.getLineCount() ?? 1,
            endColumn:
              editorInstance
                .getModel()
                ?.getLineMaxColumn(
                  editorInstance.getModel()?.getLineCount() ?? 1
                ) ?? 1,
          });
        }
      );

      onMount?.(editorInstance, monaco);
    },
    [onMount]
  );

  const handleChange: OnChange = useCallback(
    (value): void => {
      onChange?.(value ?? "");
    },
    [onChange]
  );

  const editorOptions = useMemo(
    () => ({
      readOnly,
      // A read-only result has no indentation operation to perform.
      tabFocusMode: readOnly,
      ...(!readOnly && { ariaLabel: t("inputLabel", { hint: tabHint }) }),
      lineNumbers: lineNumbers ? ("on" as const) : ("off" as const),
      minimap: { enabled: minimap },
      wordWrap,
      fontSize,
      tabSize,
      renderLineHighlight: "line" as const,
      renderWhitespace: "selection" as const,
      cursorBlinking: "smooth" as const,
      smoothScrolling: true,
      contextmenu: true,
      folding: true,
      foldingHighlight: true,
      showFoldingControls: "mouseover" as const,
      bracketPairColorization: { enabled: true },
      guides: {
        bracketPairs: true,
        indentation: true,
      },
      padding: { top: 8, bottom: 8 },
      overviewRulerLanes: 0,
      hideCursorInOverviewRuler: true,
      overviewRulerBorder: false,
    }),
    [readOnly, lineNumbers, minimap, wordWrap, fontSize, tabSize, t, tabHint]
  );

  return (
    <div
      className={cn(
        "monaco-editor-container group/editor flex flex-col",
        className
      )}
      style={{ minHeight }}
      role="region"
      aria-label={placeholder ?? `${language} code editor`}
      aria-roledescription="code editor"
    >
      <div className="min-h-0 flex-1">
        <Editor
          value={value}
          language={language}
          theme={resolvedTheme === "dark" ? "vs-dark" : "vs"}
          onChange={handleChange}
          onMount={handleEditorDidMount}
          options={editorOptions}
          loading={
            <div className="flex h-full min-h-0 flex-col items-center justify-center gap-2 p-4">
              <Skeleton className="min-h-0 w-full flex-1" />
              <span className="text-muted-foreground text-sm">
                Loading editor...
              </span>
            </div>
          }
        />
      </div>
      {!readOnly && (
        <p className="text-muted-foreground border-border hidden shrink-0 border-t px-3 py-1 text-xs group-focus-within/editor:block [@media(pointer:coarse)]:group-focus-within/editor:sr-only">
          {tabHint}
        </p>
      )}
    </div>
  );
}
