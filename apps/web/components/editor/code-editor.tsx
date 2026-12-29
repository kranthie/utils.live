"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type * as Monaco from "monaco-editor";
import Editor, { type OnMount, type OnChange } from "@monaco-editor/react";
import { useTranslations } from "next-intl";
import { useTheme } from "next-themes";
import { registerFormats } from "./format-tokens";
import { startEditor } from "./editor-runtime";
import { AssetNotice } from "./asset-recovery";
import { useHydrated } from "@/hooks/use-hydrated";
import { usePrefersReducedMotion } from "@/hooks/use-media-query";
import { useEditorDisplay } from "./workspace";
import { cn } from "@/lib/utils";
import "@/styles/editor.css";

type MonacoInstance = typeof Monaco;

// Monaco keeps one global theme registry. Define the palette once for all
// input and output editors and switch via the existing prop.
const themed = new WeakSet<MonacoInstance>();
function defineThemes(monaco: MonacoInstance): void {
  if (themed.has(monaco)) return;
  registerFormats(monaco);
  for (const dark of [false, true]) {
    monaco.editor.defineTheme(dark ? "utils-dark" : "utils-light", {
      base: dark ? "vs-dark" : "vs",
      inherit: true,
      rules: [
        { token: "", foreground: dark ? "e7f2ee" : "1b302f" },
        { token: "string", foreground: dark ? "80dfbd" : "077055" },
        { token: "keyword", foreground: dark ? "deb1ff" : "8238a0" },
        {
          token: "keyword.sql",
          foreground: dark ? "c7b6ff" : "5942ae",
          fontStyle: "bold",
        },
        { token: "tag", foreground: dark ? "97cfff" : "205e9b" },
        { token: "delimiter", foreground: dark ? "b6cac4" : "4e605d" },
        { token: "type", foreground: dark ? "f7c391" : "974319" },
        { token: "identifier", foreground: dark ? "e9f3ef" : "202f30" },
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
        { token: "operator.sql", foreground: dark ? "afc3bd" : "505c75" },
        { token: "predefined.sql", foreground: dark ? "f0b2ea" : "8b358e" },
        { token: "metatag", foreground: dark ? "ffa38f" : "b91c35" },
        { token: "metatag.html", foreground: dark ? "79b7f0" : "505c75" },
        { token: "metatag.xml", foreground: dark ? "79b7f0" : "505c75" },
        { token: "string.key.json", foreground: dark ? "aabfff" : "344ca1" },
        { token: "string.value.json", foreground: dark ? "7ce6c1" : "067454" },
        { token: "number.json", foreground: dark ? "f0b2ea" : "8b358e" },
        { token: "keyword.json", foreground: dark ? "f0b2ea" : "8b358e" },
      ],
      colors: {
        "editor.background": dark ? "#121717" : "#ffffff",
        "editor.foreground": dark ? "#edf5f2" : "#182b2a",
        "editorLineNumber.foreground": dark ? "#8ea39d" : "#64736f",
        "editorLineNumber.dimmedForeground": dark ? "#8ea39d" : "#64736f",
        "editorBracketHighlight.foreground1": dark ? "#b3abf7" : "#6353a0",
        "editorBracketHighlight.foreground2": dark ? "#79d5b7" : "#126b56",
        "editorBracketHighlight.foreground3": dark ? "#e9b282" : "#97501a",
        "editorIndentGuide.background1": dark ? "#273634" : "#e3ebe9",
        "editorIndentGuide.activeBackground1": dark ? "#56877b" : "#9dbbb4",
        "editorCursor.foreground": dark ? "#80e5c5" : "#056653",
        "scrollbarSlider.background": dark ? "#c7e6e12a" : "#385f5728",
        "scrollbarSlider.hoverBackground": dark ? "#c7e6e155" : "#385f5756",
        "scrollbarSlider.activeBackground": dark ? "#c7e6e199" : "#385f5784",
        "editorBracketHighlight.unexpectedBracket.foreground": dark
          ? "#ff8f9e"
          : "#b91c35",
        "editorLineNumber.activeForeground": dark ? "#c0f6e4" : "#344ca1",
        "editor.lineHighlightBackground": dark ? "#1b2725" : "#f3f8f6",
        "editor.lineHighlightBorder": "#00000000",
        "editor.selectionBackground": dark ? "#357b7070" : "#86d6bf70",
        "editor.placeholder.foreground": dark ? "#afc3bd" : "#596b67",
      },
    });
  }
  themed.add(monaco);
}

interface CodeEditorProps {
  paired?: boolean;
  fullscreen?: boolean;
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
  paired = false,
  value,
  onChange,
  language = "plaintext",
  placeholder,
  loading,
  readOnly = false,
  fullscreen = false,
  lineNumbers: showLineNumbers,
  minimap = false,
  wordWrap: wrapMode,
  fontSize: textSize,
  tabSize = 2,
  minHeight = "200px",
  className,
  onMount,
}: CodeEditorProps): React.ReactElement {
  const { resolvedTheme } = useTheme();
  const hydrated = useHydrated();
  const reducedMotion = usePrefersReducedMotion();
  const display = useEditorDisplay();
  const fontSize =
    textSize ?? (fullscreen ? Math.max(16, display.size) : display.size);
  const wordWrap = wrapMode ?? (display.wrap ? "on" : "off");
  const lineNumbers = showLineNumbers ?? display.numbers;
  const mountedEditor = useRef<Monaco.editor.IStandaloneCodeEditor | null>(
    null
  );
  // Monaco switches the color map globally before it schedules the line
  // repaint. Flush stale token classes on all mounted panes in that turn.
  useEffect(() => {
    mountedEditor.current?.render(true);
  }, [resolvedTheme]);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">(
    "loading"
  );
  const ready = status === "ready";
  const [editingFallback, setEditingFallback] = useState(false);
  useEffect(() => {
    let active = true;
    void startEditor().then(
      () => {
        if (active) setStatus("ready");
      },
      () => {
        if (active) setStatus("failed");
      }
    );
    return () => {
      active = false;
    };
  }, []);
  const t = useTranslations("editor");
  const [shortcut, setShortcut] = useState("Ctrl+M");
  const tabHint = t("keyboard.tabHint", { shortcut });

  const handleEditorDidMount: OnMount = useCallback(
    (
      editorInstance: Monaco.editor.IStandaloneCodeEditor,
      monaco: MonacoInstance
    ): void => {
      mountedEditor.current = editorInstance;
      editorInstance.onDidDispose(() => {
        if (mountedEditor.current === editorInstance)
          mountedEditor.current = null;
      });
      if (/Macintosh|Mac OS X/i.test(navigator.userAgent)) {
        setShortcut("Control+Shift+M");
      }

      // The font name is resolved before Monaco measures glyph widths.
      const font = getComputedStyle(document.documentElement)
        .getPropertyValue("--type-code")
        .trim();
      if (font)
        editorInstance.updateOptions({
          fontFamily: font + ", ui-monospace, monospace",
        });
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

      // Keep Monaco's focus-aware Select All binding. Registering Ctrl/Cmd+A
      // per pane overrides the active editor with the last pane to mount.
      // Typing a complete object over Select All must replace the document.
      // Keep normal quote and bracket wrapping for smaller selections.
      if (!readOnly) {
        let replaceDocument = false;
        editorInstance.onDidChangeCursorSelection(
          ({ selection, secondarySelections }) => {
            const all =
              !selection.isEmpty() &&
              !secondarySelections.length &&
              editorInstance
                .getModel()
                ?.getFullModelRange()
                .equalsRange(selection) === true;
            if (all !== replaceDocument) {
              replaceDocument = all;
              editorInstance.updateOptions({
                autoSurround: all ? "never" : "languageDefined",
              });
            }
          }
        );
      }
      onMount?.(editorInstance, monaco);
    },
    [onMount, readOnly]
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
      // Paired editors mark explicit selections in both documents. Monaco's
      // delayed cursor highlighter can reject on a quick history change.
      ...(paired && {
        occurrencesHighlight: "off" as const,
        selectionHighlight: true,
      }),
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
      cursorBlinking: reducedMotion ? ("solid" as const) : ("blink" as const),
      smoothScrolling: !reducedMotion,
      contextmenu: true,
      folding: true,
      foldingHighlight: true,
      showFoldingControls: "mouseover" as const,
      bracketPairColorization: { enabled: true },
      guides: {
        bracketPairs: false,
        indentation: true,
      },
      padding: { top: 12, bottom: 12 },
      overviewRulerLanes: 0,
      hideCursorInOverviewRuler: true,
      overviewRulerBorder: false,
    }),
    [
      paired,
      readOnly,
      lineNumbers,
      minimap,
      wordWrap,
      fontSize,
      tabSize,
      t,
      tabHint,
      reducedMotion,
    ]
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
      {!readOnly && status === "failed" && <AssetNotice part="editor" />}
      <div className="min-h-0 flex-1">
        {!hydrated ? (
          (loading ?? (
            <span className="text-muted-foreground text-sm">
              {t("output.loadingEditor")}
            </span>
          ))
        ) : !ready || editingFallback ? (
          (loading ?? (
            <textarea
              className="bg-canvas text-foreground placeholder:text-muted-foreground focus-visible:ring-ring block size-full resize-none p-3 font-mono outline-hidden focus-visible:ring-2 focus-visible:ring-inset"
              style={{ fontSize }}
              wrap={wordWrap === "off" ? "off" : "soft"}
              aria-label={
                placeholder ?? t(readOnly ? "output.title" : "input.title")
              }
              placeholder={readOnly ? undefined : t("input.typeOrPaste")}
              value={value}
              readOnly={readOnly}
              onChange={(e) => onChange?.(e.target.value)}
              onFocus={() => setEditingFallback(true)}
              onBlur={() => setEditingFallback(false)}
              autoCapitalize="off"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
            />
          ))
        ) : (
          <Editor
            value={value}
            language={language}
            beforeMount={defineThemes}
            theme={resolvedTheme === "dark" ? "utils-dark" : "utils-light"}
            onChange={handleChange}
            onMount={handleEditorDidMount}
            options={editorOptions}
            loading={loading ?? null}
          />
        )}
      </div>
      {!readOnly && ready && !editingFallback && (
        <p className="editor-keyboard-hint text-muted-foreground border-border hidden shrink-0 border-t px-3 py-1 text-xs group-focus-within/editor:block [@media(pointer:coarse)]:group-focus-within/editor:sr-only">
          {tabHint}
        </p>
      )}
    </div>
  );
}
