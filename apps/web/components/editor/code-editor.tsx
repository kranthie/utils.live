"use client";

import { useCallback, useMemo, useState } from "react";
import type * as Monaco from "monaco-editor";
import Editor, { type OnMount, type OnChange } from "@monaco-editor/react";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import "@/styles/editor.css";

type MonacoInstance = typeof Monaco;

// Monaco keeps one global theme registry. Define the palette once for all
// input, output and documentation editors and switch via the existing prop.
const themed = new WeakSet<MonacoInstance>();
function defineThemes(monaco: MonacoInstance): void {
  if (themed.has(monaco)) return;
  for (const dark of [false, true]) {
    monaco.editor.defineTheme(dark ? "utils-dark" : "utils-light", {
      base: dark ? "vs-dark" : "vs",
      inherit: true,
      rules: [
        // A few inherited Monaco colors disappear against the light canvas,
        // including SQL operators, HTML attributes and YAML numbers.
        { token: "comment", foreground: dark ? "93b884" : "226735" },
        { token: "number", foreground: dark ? "b5cea8" : "067454" },
        { token: "constant", foreground: dark ? "79b7f0" : "b91c35" },
        { token: "attribute.name", foreground: dark ? "9cdcfe" : "b91c35" },
        {
          token: "attribute.value.number",
          foreground: dark ? "b5cea8" : "067454",
        },
        {
          token: "attribute.value.unit",
          foreground: dark ? "b5cea8" : "067454",
        },
        { token: "string.sql", foreground: dark ? "ffa38f" : "b91c35" },
        { token: "operator.sql", foreground: dark ? "a6b2c9" : "505c75" },
        { token: "predefined.sql", foreground: dark ? "e79aee" : "9535a5" },
        { token: "metatag", foreground: dark ? "ffa38f" : "b91c35" },
        { token: "metatag.html", foreground: dark ? "79b7f0" : "505c75" },
        { token: "metatag.xml", foreground: dark ? "79b7f0" : "505c75" },
        { token: "string.key.json", foreground: dark ? "9facff" : "3148ce" },
        { token: "string.value.json", foreground: dark ? "54deb3" : "067454" },
        { token: "number.json", foreground: dark ? "e79aee" : "9535a5" },
        { token: "keyword.json", foreground: dark ? "e79aee" : "9535a5" },
      ],
      colors: {
        "editor.background": dark ? "#10131b" : "#ffffff",
        "editor.foreground": dark ? "#eff3ff" : "#121828",
        "editorLineNumber.foreground": dark ? "#96a4bf" : "#606a80",
        "editorLineNumber.dimmedForeground": dark ? "#96a4bf" : "#606a80",
        "editorBracketHighlight.foreground2": dark ? "#da70d6" : "#187037",
        "editorBracketHighlight.unexpectedBracket.foreground": dark
          ? "#ff8f9e"
          : "#b91c35",
        "editorLineNumber.activeForeground": dark ? "#d9e0ff" : "#3148ce",
        "editor.lineHighlightBackground": dark ? "#171c27" : "#f6f8fc",
        "editor.lineHighlightBorder": "#00000000",
        "editor.selectionBackground": dark ? "#4156ac90" : "#a9bbff80",
        "editor.placeholder.foreground": dark ? "#a6b2c9" : "#5d687d",
      },
    });
  }
  themed.add(monaco);
}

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
  /** Content to show in place of the skeleton until Monaco is ready. */
  loading?: React.ReactNode;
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
  loading,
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
  const t = useTranslations("editor");
  const [shortcut, setShortcut] = useState("Ctrl+M");
  const tabHint = t("keyboard.tabHint", { shortcut });

  const handleEditorDidMount: OnMount = useCallback(
    (
      editorInstance: Monaco.editor.IStandaloneCodeEditor,
      monaco: MonacoInstance
    ): void => {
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
      ...(!readOnly && {
        ariaLabel: t("keyboard.inputLabel", { hint: tabHint }),
      }),
      lineNumbersMinChars: 3,
      renderLineHighlightOnlyWhenFocus: true,
      lineHeight: Math.round(fontSize * 1.55),
      placeholder: readOnly ? undefined : t("input.typeOrPaste"),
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
      padding: { top: 12, bottom: 12 },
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
          beforeMount={defineThemes}
          theme={resolvedTheme === "dark" ? "utils-dark" : "utils-light"}
          onChange={handleChange}
          onMount={handleEditorDidMount}
          options={editorOptions}
          loading={
            loading ?? (
              <div className="flex h-full min-h-0 flex-col items-center justify-center gap-2 p-4">
                <Skeleton className="min-h-0 w-full flex-1" />
                <span className="text-muted-foreground text-sm">
                  Loading editor...
                </span>
              </div>
            )
          }
        />
      </div>
      {!readOnly && (
        <p className="editor-keyboard-hint text-muted-foreground border-border hidden shrink-0 border-t px-3 py-1 text-xs group-focus-within/editor:block [@media(pointer:coarse)]:group-focus-within/editor:sr-only">
          {tabHint}
        </p>
      )}
    </div>
  );
}
