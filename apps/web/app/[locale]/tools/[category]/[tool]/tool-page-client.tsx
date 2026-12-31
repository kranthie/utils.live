"use client";

import { QuickHelp } from "@/components/tools/quick-help";
import { liveArtwork } from "@/lib/tools/artwork";
import type { ToolNote } from "@/lib/tools/tool-notes";

import { isFeedGenerator } from "@/lib/tools/feed";
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  WorkspaceModes,
  usesOriginalFile,
} from "@/components/tools/workspace-modes";
import {
  Play,
  BookOpen,
  SlidersHorizontal,
  ArrowDown,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  Keyboard,
} from "lucide-react";
import { useTranslations } from "next-intl";
import type {
  ToolMeta,
  ToolUIConfig,
  ToolExample,
} from "@utils-live/tools/constants";
import { DIFF_TOOL_PATTERNS } from "@utils-live/tools/constants";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useMacShortcuts } from "@/components/shared/keyboard-shortcut";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { jumpToPanel } from "@/components/tools/tool-layout";
import {
  FormatControls,
  getFormatSettings,
} from "@/components/tools/format-controls";
import { ToolOptions } from "@/components/tools/tool-options";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import dynamic from "next/dynamic";
import { Workspace, WorkspaceControls } from "@/components/editor/workspace";
import {
  ToolDocumentation,
  type Example,
} from "@/components/tools/tool-documentation";
import type { WorkflowStep } from "@/lib/tools/workflow-return";
import { takeToolHandoff } from "@/lib/tools/tool-handoff";
import {
  receiveUnitQueries,
  type UnitQuery,
} from "@/lib/tools/unit-navigation";
import { RelatedTools } from "@/components/tools/related-tools";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useHydrated } from "@/hooks/use-hydrated";
import { useIsMobile } from "@/hooks/use-media-query";
import { useKeyboardShortcut } from "@/hooks/use-keyboard-shortcut";
import { readPreferences, savePreferences } from "@/lib/tools/tool-preferences";
import { useAnalytics } from "@/hooks/use-analytics";
import { useRecordRecentTool } from "@/hooks/use-recent-tools";
import type { PrimeSample, ToolCardData } from "@/lib/tools/get-tool";
import { cn } from "@/lib/utils";
import { isCssDesigner } from "@/lib/tools/css-example";
import { hasReferenceList } from "@/lib/tools/reference-list";
import {
  StandardToolLayout,
  DiffToolLayout,
  GeneratorToolLayout,
  getToolVariant,
} from "./layouts";
import {
  CompactOption,
  compactOption,
} from "@/components/tools/compact-option";
import type { FormattedSchema } from "./layouts";
import {
  getSampleData,
  requiresJsonInput,
  exampleEditorText,
} from "./layouts/utils";

const ReferenceSearch = dynamic(() =>
  import("@/components/tools/reference-search").then(
    (module) => module.ReferenceSearch
  )
);

const PrimeWorkspace = dynamic(() =>
  import("@/components/tools/prime-workspace").then((m) => m.PrimeWorkspace)
);

const RegexControls = dynamic(() =>
  import("@/components/tools/regex-workspace").then((m) => m.RegexControls)
);

interface ToolPageClientProps {
  navigation: React.ReactNode;
  heading: React.ReactNode;
  hasGuides: boolean;
  notes?: ToolNote[];
  primeSample?: PrimeSample;
  tool: ToolMeta;
  ui: ToolUIConfig;
  inputSchema: Record<string, unknown>;
  optionsSchema: Record<string, unknown>;
  outputSchema: Record<string, unknown>;
  relatedTools: ToolCardData[];
  examples: ToolExample[];
}

export function ToolPageClient(props: ToolPageClientProps): React.ReactElement {
  useRecordRecentTool(props.tool.id);
  return <ToolPageBody key={props.tool.id} {...props} />;
}

function ToolPageBody({
  navigation,
  heading,
  hasGuides,
  tool,
  notes,
  ui: defaults,
  inputSchema,
  optionsSchema,
  outputSchema,
  relatedTools,
  examples,
  primeSample,
}: ToolPageClientProps): React.ReactElement {
  const ui = useMemo(
    () =>
      usesOriginalFile(tool.id)
        ? { ...defaults, allowFileUpload: false }
        : defaults,
    [defaults, tool.id]
  );
  const primary = tool.id === "regex/regex-tester" ? "single" : "text";
  const [mode, setMode] = useState(primary);
  const shortcutsEnabled = mode === primary;
  const t = useTranslations("tools.shell");
  const entry = useTranslations("editor.input");
  const ready = useHydrated();
  // Determine tool variant
  const variant = useMemo(
    () => getToolVariant(tool, inputSchema, DIFF_TOOL_PATTERNS),
    [tool, inputSchema]
  );

  const reference = useTranslations("tools.reference");
  const lookup = variant === "generator" && hasReferenceList(tool.id);
  const liveGenerator =
    lookup ||
    isCssDesigner(tool.id) ||
    isFeedGenerator(tool.id) ||
    tool.id === "datetime/holiday-lookup" ||
    liveArtwork(tool.id);
  const docs = useTranslations("tools.documentation");
  const confirmReplace = useRef<HTMLDialogElement>(null);
  const [selectedExample, selectExample] = useState("0");
  const pendingLoad = useRef<{ example: Example; jump: boolean } | null>(null);
  const protectInput = useRef(false);
  const generatorEdited = useRef(false);
  const optionsEdited = useRef(false);

  const structuredInput = requiresJsonInput(inputSchema);

  // Options state (shared across all variants)
  const [options, setOptions] = useState<Record<string, unknown>>({});

  // Generator-specific input values
  const [generatorInputValues, setGeneratorInputValues] = useState<
    Record<string, unknown>
  >({});

  // Example input state (set when user clicks "Load Example")
  // Counter ensures useEffect fires even when the same example is loaded twice.
  const [exampleInput, setExampleInput] = useState<{
    value: string;
    seq: number;
  }>({ value: "", seq: 0 });

  const handleOptionsChange = useCallback(
    (newOptions: Record<string, unknown>) => {
      optionsEdited.current = Object.entries(newOptions).some(
        ([key, value]) =>
          ((typeof value === "string" && value !== "") ||
            (value !== null && typeof value === "object")) &&
          !(
            optionsSchema.properties as
              | Record<string, { enum?: unknown[] }>
              | undefined
          )?.[key]?.enum
      );
      setOptions(newOptions);
      savePreferences(tool.id, "options", newOptions, optionsSchema);
    },
    [tool.id, optionsSchema]
  );

  const handleGeneratorInputChange = useCallback(
    (newValues: Record<string, unknown>) => {
      setGeneratorInputValues(newValues);
      savePreferences(tool.id, "inputs", newValues, inputSchema);
    },
    [tool.id, inputSchema]
  );

  const editGenerator = useCallback(
    (next: Record<string, unknown>) => {
      generatorEdited.current = !lookup || Boolean(next.filter || next.search);
      handleGeneratorInputChange(next);
    },
    [handleGeneratorInputChange, lookup]
  );

  // Pending generator example: when set, a useEffect applies values and triggers execution
  const [pendingGeneratorExample, setPendingGeneratorExample] = useState<{
    values: Record<string, unknown>;
    seq: number;
  }>({ values: {}, seq: 0 });

  // Handler for loading an example into the editor
  const handleLoadExample = useCallback(
    (example: {
      input: string | Record<string, unknown>;
      options?: Record<string, unknown>;
    }) => {
      // Reproduce the documented run without replacing remembered settings.
      // Only changes the user makes directly should be persisted.
      const previewOptions = example.options ?? {};
      setOptions(previewOptions);

      // Generator tools: load values into form fields via state
      if (variant === "generator") {
        let values: Record<string, unknown>;
        if (typeof example.input === "object" && example.input !== null) {
          values = example.input;
        } else {
          // String input: map to the first string property in the input schema
          const properties = (inputSchema.properties ?? {}) as Record<
            string,
            Record<string, unknown>
          >;
          const firstStringKey = Object.entries(properties).find(
            ([, prop]) => prop.type === "string"
          )?.[0];
          values = firstStringKey ? { [firstStringKey]: example.input } : {};
        }
        setGeneratorInputValues(values);
        if (!liveGenerator)
          setPendingGeneratorExample((prev) => ({ values, seq: prev.seq + 1 }));
        toast.success(t("exampleLoaded"), { duration: 2000 });
        return;
      }

      // Standard / diff: load into editor
      const inputStr = exampleEditorText(
        example.input,
        variant === "diff" || structuredInput
      );
      setExampleInput((prev) => ({ value: inputStr, seq: prev.seq + 1 }));
      toast.success(t("exampleLoaded"), { duration: 2000 });
    },
    [variant, inputSchema, structuredInput, t, liveGenerator]
  );

  const loadExample = useCallback(
    (example: Example, jump: boolean): void => {
      // Change modes only after any replacement has been confirmed.
      setMode(primary);
      handleLoadExample(example);
      const index = examples.indexOf(example);
      if (index >= 0) selectExample(String(index));
      generatorEdited.current = false;
      optionsEdited.current = false;
      if (jump) {
        const section = document.getElementById("workspace");
        section?.focus({ preventScroll: true });
        section?.scrollIntoView({ block: "start" });
      }
    },
    [examples, handleLoadExample, primary]
  );
  const requestExample = useCallback(
    (example: Example, jump = true): void => {
      if (
        (protectInput.current ||
          generatorEdited.current ||
          optionsEdited.current) &&
        confirmReplace.current
      ) {
        pendingLoad.current = { example, jump };
        confirmReplace.current.showModal();
        return;
      }
      loadExample(example, jump);
    },
    [loadExample]
  );

  // Child layout execution state
  const executeFnRef = useRef<() => void>(() => {});
  const resetFnRef = useRef<() => void>(() => {});
  const [isExecuting, setIsExecuting] = useState(false);
  const [isDebouncing, setIsDebouncing] = useState(false);
  const [hasInput, setHasInput] = useState(false);

  const handleExecuteReady = useCallback(
    (fns: {
      execute: () => void;
      reset: () => void;
      isExecuting: boolean;
      isDebouncing: boolean;
      hasInput: boolean;
      hasDraft?: boolean;
    }) => {
      executeFnRef.current = fns.execute;
      resetFnRef.current = fns.reset;
      setIsExecuting(fns.isExecuting);
      setIsDebouncing(fns.isDebouncing);
      protectInput.current = fns.hasDraft ?? false;
      setHasInput(fns.hasInput);
    },
    []
  );

  // Auto-execute after generator example is loaded
  const pendingExampleSeqRef = useRef(0);
  useEffect(() => {
    if (pendingGeneratorExample.seq === 0) return;
    if (pendingGeneratorExample.seq === pendingExampleSeqRef.current) return;
    pendingExampleSeqRef.current = pendingGeneratorExample.seq;
    // Trigger execution after React processes the state update
    requestAnimationFrame(() => {
      executeFnRef.current();
    });
  }, [pendingGeneratorExample]);

  const [workflowStep, setWorkflowStep] = useState<WorkflowStep>();
  const hydratedTool = useRef<string | null>(null);
  useEffect(() => {
    if (hydratedTool.current === tool.id) return;
    hydratedTool.current = tool.id;
    const transfer = takeToolHandoff(tool.id, window.location.hash);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- initialize controls from the transfer or saved preferences
    setOptions(
      transfer?.options ?? readPreferences(tool.id, "options", optionsSchema)
    );
    if (transfer) {
      if (transfer.entryId)
        setWorkflowStep({ ...transfer, entryId: transfer.entryId });
      setExampleInput((prev) => ({ value: transfer.input, seq: prev.seq + 1 }));
      if (window.location.hash.startsWith("#transfer-")) {
        try {
          window.history.replaceState(
            window.history.state,
            "",
            window.location.pathname + window.location.search
          );
        } catch {
          // Restricted browsers can leave the spent, opaque fragment in place.
        }
      }
    }
    setGeneratorInputValues(
      variant === "generator"
        ? readPreferences(tool.id, "inputs", inputSchema)
        : {}
    );
  }, [tool.id, optionsSchema, inputSchema, variant]);

  // Reset options to defaults with undo support
  const handleResetOptions = useCallback(() => {
    const previousOptions = options;
    handleOptionsChange({});
    toast(t("resetToDefaults"), {
      action: {
        label: t("undoLabel"),
        onClick: () => handleOptionsChange(previousOptions),
      },
      duration: 5000,
    });
  }, [options, handleOptionsChange, t]);

  // Analytics tracking
  const { trackExecute, trackCopy } = useAnalytics(tool.id, tool.category);

  // Manual execute handler
  const handleExecute = useCallback(() => {
    executeFnRef.current();
    trackExecute();
  }, [trackExecute]);

  // Keyboard shortcut: Ctrl+Enter to execute
  useKeyboardShortcut(
    ["ctrl", "Enter"],
    () => {
      handleExecute();
    },
    { preventDefault: true, enabled: shortcutsEnabled }
  );

  const resetGenerator = (): void => {
    const oldInput = generatorInputValues;
    const oldOptions = options;
    generatorEdited.current = false;
    handleGeneratorInputChange({});
    handleOptionsChange({});
    resetFnRef.current();
    toast(t("resetToDefaults"), {
      action: {
        label: t("undoLabel"),
        onClick: () => {
          editGenerator(oldInput);
          handleOptionsChange(oldOptions);
        },
      },
    });
  };

  // Keep plain Escape available to dismiss editors, menus and dialogs.
  useKeyboardShortcut(
    ["alt", "shift", "Backspace"],
    () => {
      if (lookup) {
        editGenerator({});
        document.querySelector<HTMLInputElement>("#panel-input input")?.focus();
      } else if (variant === "generator") resetGenerator();
      else resetFnRef.current();
    },
    { preventDefault: false, enabled: shortcutsEnabled }
  );

  // Options schema formatting
  const optionsSchemaFormatted = optionsSchema as unknown as FormattedSchema;

  const hasOptions =
    optionsSchemaFormatted?.properties &&
    Object.keys(optionsSchemaFormatted.properties).length > 0;

  const optionsCount = hasOptions
    ? Object.keys(optionsSchemaFormatted.properties).length
    : 0;

  // Keep free-text controls (such as a regex pattern) and missing required
  // values in view. Compact settings with usable defaults on narrow screens.
  const isMobile = useIsMobile();
  const fields = Object.entries(optionsSchemaFormatted.properties ?? {});
  const needsEntry = fields.some(
    ([key, field]) =>
      (field.type === "string" && !field.enum) ||
      (field.default === undefined &&
        optionsSchemaFormatted.required?.includes(key))
  );
  const modified = fields.some(
    ([key, field]) =>
      options[key] !== undefined && options[key] !== field.default
  );
  const [expanded, setExpanded] = useState<boolean>();
  // Include the expanded desktop controls in the static export. A media
  // query keeps the optional settings collapsed on phones until hydration.
  const optionsOpen =
    expanded ??
    (tool.id !== "csv/filter" &&
      optionsCount <= 3 &&
      (!ready || !isMobile || needsEntry));
  const prime = tool.id === "math/prime-factorization";
  const converter =
    tool.category === "math" && tool.subgroup === "Unit Converters";
  const [pendingConversion, setPendingConversion] = useState<UnitQuery>();
  const applyConversion = useCallback((query: UnitQuery): void => {
    // A search is a temporary selection. Keep the user's remembered defaults.
    setOptions(query.options);
    if (query.input)
      setExampleInput((previous) => ({
        value: query.input,
        seq: previous.seq + 1,
      }));
    const workspace = document.getElementById("workspace");
    workspace?.focus({ preventScroll: true });
    workspace?.scrollIntoView({ block: "start" });
  }, []);
  useEffect(() => {
    if (!converter) return;
    return receiveUnitQueries(tool.id, (query) => {
      if (query.input && protectInput.current && confirmReplace.current) {
        setPendingConversion(query);
        confirmReplace.current.showModal();
      } else applyConversion(query);
    });
  }, [converter, tool.id, applyConversion]);
  const labels = useTranslations("tools");
  const [unitText, setUnitText] = useState(false);
  const regex = tool.id === "regex/regex-tester";
  const showOptions =
    hasOptions &&
    !converter &&
    variant !== "generator" &&
    tool.id !== "json/path-query" &&
    !regex;

  const formatSettings = showOptions
    ? getFormatSettings(optionsSchemaFormatted.properties)
    : null;

  const compact = showOptions ? compactOption(fields) : undefined;
  const panel = showOptions && !formatSettings && !compact;

  // Determine mobile panel labels
  const { inputLabel, outputLabel } = useMemo(() => {
    if (variant === "generator") {
      return { inputLabel: t("configureLabel"), outputLabel: t("outputLabel") };
    }

    const renderer = ui.outputRenderer;
    const name = tool.name.toLowerCase();

    if (
      renderer === "html" ||
      renderer === "markdown" ||
      renderer === "image" ||
      renderer === "diagram"
    ) {
      return { inputLabel: t("editLabel"), outputLabel: t("previewLabel") };
    }

    if (
      name.includes("convert") ||
      name.includes("to ") ||
      name.includes("transform")
    ) {
      return { inputLabel: t("sourceLabel"), outputLabel: t("convertedLabel") };
    }

    return { inputLabel: t("inputLabel"), outputLabel: t("outputLabel") };
  }, [ui.outputRenderer, tool.name, variant, t]);

  const action = useTranslations("tools.formAction");
  const command = tool.name.endsWith("Calculator")
    ? action("calculate")
    : tool.name.endsWith("Builder")
      ? action("build")
      : /(Reference|Table|List|Lookup|World Clock)$/.test(tool.name)
        ? action("show")
        : t("generate");
  const modKey = useMacShortcuts() ? "\u2318" : "Ctrl";

  // Compute sample data: prefer first example's input, fall back to generic category data
  const sampleInput = useMemo(() => {
    if (examples.length > 0) {
      return exampleEditorText(examples[0]!.input, structuredInput);
    }
    return getSampleData(ui.inputLanguage, tool.category);
  }, [examples, ui.inputLanguage, tool.category, structuredInput]);

  // Memoize mapped related tools to avoid recreating objects array on every render
  const mappedRelatedTools = useMemo(
    () =>
      relatedTools.map((t) => ({
        id: t.id,
        name: t.name,
        description: t.description,
        icon: t.icon,
      })),
    [relatedTools]
  );

  const workspace = (
    <div className="flex min-w-0 flex-col gap-3 sm:gap-4">
      <WorkspaceModes
        toolId={tool.id}
        options={options}
        maxFileSize={ui.maxFileSize}
        mode={mode}
        setMode={setMode}
      >
        <Workspace>
          {/* Options panel — collapsible, above the editor (non-generator only) */}
          {tool.id === "json/path-query" && (
            <div className="grid gap-2">
              <label htmlFor="json-path-query" className="text-sm font-medium">
                {t("jsonPathLabel")}
              </label>
              <Input
                id="json-path-query"
                disabled={!ready}
                value={typeof options.query === "string" ? options.query : "$"}
                autoComplete="off"
                spellCheck={false}
                className="font-mono"
                aria-describedby="json-path-help"
                onChange={(event) =>
                  handleOptionsChange({ ...options, query: event.target.value })
                }
              />
              <p id="json-path-help" className="text-muted-foreground text-sm">
                {t("jsonPathHelp")}
              </p>
            </div>
          )}
          {prime ? (
            <PrimeWorkspace
              sample={primeSample}
              exampleInput={exampleInput.value}
              exampleInputSeq={exampleInput.seq}
              onCopy={trackCopy}
              onExecuteReady={handleExecuteReady}
            />
          ) : (
            <Collapsible open={optionsOpen} onOpenChange={setExpanded}>
              <div
                className={cn(
                  "workspace-toolbar flex flex-wrap items-center gap-1.5 sm:gap-3",
                  formatSettings && "has-format-settings",
                  (compact || lookup) && "has-compact-option",
                  lookup && "reference-toolbar"
                )}
              >
                {converter && (
                  <div
                    className="form-toggle"
                    role="group"
                    aria-label={inputLabel}
                  >
                    <button
                      type="button"
                      aria-pressed={!unitText}
                      disabled={!ready}
                      onClick={() => setUnitText(false)}
                    >
                      {labels("units.unitView")}
                    </button>
                    <button
                      type="button"
                      aria-pressed={unitText}
                      disabled={!ready}
                      onClick={() => setUnitText(true)}
                    >
                      {t("textView")}
                    </button>
                  </div>
                )}
                {lookup && (
                  <ReferenceSearch
                    toolId={tool.id}
                    schema={inputSchema}
                    values={generatorInputValues}
                    onChange={editGenerator}
                    disabled={!ready}
                  />
                )}
                {regex && (
                  <div className="min-w-0 flex-[1_1_32rem]">
                    <RegexControls
                      options={options}
                      onChange={handleOptionsChange}
                      modified={modified}
                      onReset={handleResetOptions}
                    />
                  </div>
                )}
                {compact && (
                  <CompactOption
                    option={compact}
                    values={options}
                    disabled={!ready}
                    onChange={handleOptionsChange}
                    modified={modified}
                    onReset={handleResetOptions}
                  />
                )}
                {formatSettings && (
                  <FormatControls
                    settings={formatSettings}
                    jsonOnlySort={tool.id === "api/response-formatter"}
                    options={options}
                    onChange={handleOptionsChange}
                    modified={modified}
                    onReset={handleResetOptions}
                  />
                )}
                {(variant === "diff" || lookup) && examples[0] && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={!ready}
                    className={cn(
                      lookup ? "lookup-sample" : "paired-sample",
                      "h-11 gap-1.5 px-3 md:h-10"
                    )}
                    aria-label={entry("loadSampleAriaLabel")}
                    title={examples[0].title}
                    onClick={() => requestExample(examples[0]!, false)}
                  >
                    <BookOpen aria-hidden="true" />
                    <span>{entry("sampleButton")}</span>
                  </Button>
                )}
                {panel && (
                  <CollapsibleTrigger asChild disabled={!ready}>
                    <button
                      type="button"
                      className="bg-card hover:border-brand/50 focus-visible:ring-ring flex h-11 items-center gap-2 rounded-lg border px-3 text-sm font-medium transition-colors focus-visible:ring-2 md:h-10"
                    >
                      <SlidersHorizontal className="text-muted-foreground size-4" />
                      {t("options")}
                      <span className="text-muted-foreground text-xs">
                        {modified
                          ? t("optionsChanged")
                          : t("optionsCount", { count: optionsCount })}
                      </span>
                      {optionsOpen ? (
                        <ChevronUp className="size-4" />
                      ) : (
                        <ChevronDown className="size-4" />
                      )}
                    </button>
                  </CollapsibleTrigger>
                )}
                {/* Action buttons */}
                <div className="ml-auto flex flex-wrap items-center justify-end gap-1">
                  {/* Use the same toolbar in exported HTML and after hydration. */}
                  {(variant !== "generator" || liveGenerator) && (
                    <TooltipProvider>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <Badge
                            variant="secondary"
                            className="text-success mr-2 hidden cursor-default items-center gap-1.5 border-0 bg-transparent px-0 text-xs font-medium md:flex"
                          >
                            <span
                              className={cn(
                                "inline-block h-1.5 w-1.5 rounded-full",
                                isDebouncing
                                  ? "animate-pulse bg-yellow-500"
                                  : isExecuting
                                    ? "animate-pulse bg-blue-500"
                                    : "bg-success"
                              )}
                              aria-hidden="true"
                            />
                            {t("auto")}
                            <span className="sr-only">
                              {isDebouncing
                                ? t("autoWaiting")
                                : isExecuting
                                  ? t("autoExecuting")
                                  : t("autoReady")}
                            </span>
                          </Badge>
                        </TooltipTrigger>
                        <TooltipContent>{t("autoTooltip")}</TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  )}
                  {variant === "generator" && !liveGenerator && (
                    <Button
                      className="min-h-11"
                      onClick={handleExecute}
                      disabled={isExecuting || !hasInput}
                    >
                      <Play className="mr-2 h-4 w-4" />
                      {isExecuting ? t("generating") : command}
                      <span className="ml-1 hidden text-xs md:inline">
                        {modKey}+Enter
                      </span>
                    </Button>
                  )}
                  <button
                    type="button"
                    onClick={() => jumpToPanel("output")}
                    className="text-primary inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-lg text-[13px] font-medium hover:underline md:hidden"
                  >
                    <span
                      className={
                        compact || lookup
                          ? "max-[410px]:sr-only"
                          : formatSettings
                            ? "max-[359px]:sr-only"
                            : undefined
                      }
                    >
                      {variant === "generator" && !liveGenerator
                        ? t("viewResult")
                        : t("liveOutput")}
                    </span>
                    <ArrowDown className="size-4" />
                  </button>
                  <WorkspaceControls
                    showDisplay={
                      converter
                        ? unitText
                        : variant !== "generator" ||
                          ui.outputRenderer === "code"
                    }
                  />
                  {/* Keyboard shortcuts popover (UTI-64) */}
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="ghost"
                        size="sm"
                        className={cn(
                          "text-muted-foreground size-11 p-0 max-[380px]:hidden md:size-9",
                          (formatSettings || compact || lookup) &&
                            "max-[480px]:hidden"
                        )}
                        aria-label={t("keyboardShortcutsAriaLabel")}
                        title={t("keyboardShortcuts")}
                      >
                        <Keyboard className="h-4 w-4" />
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-56" align="end">
                      <p className="mb-2 text-sm font-medium">
                        {t("keyboardShortcuts")}
                      </p>
                      <ul className="space-y-1.5 text-sm">
                        <li className="flex items-center justify-between">
                          <span className="text-muted-foreground">
                            {t("shortcutExecute")}
                          </span>
                          <kbd className="bg-muted rounded px-1.5 py-0.5 font-mono text-xs">
                            {modKey}+Enter
                          </kbd>
                        </li>
                        <li className="flex items-center justify-between">
                          <span className="text-muted-foreground">
                            {t("shortcutClear")}
                          </span>
                          <kbd className="bg-muted rounded px-1.5 py-0.5 font-mono text-xs">
                            Alt+Shift+Backspace
                          </kbd>
                        </li>
                      </ul>
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
              {panel && (
                <CollapsibleContent
                  className={
                    !ready && !needsEntry ? "max-md:hidden" : undefined
                  }
                >
                  <div className="surface mt-2 p-4">
                    <ToolOptions
                      schema={optionsSchemaFormatted}
                      values={options}
                      onChange={handleOptionsChange}
                      disabled={isExecuting}
                      showHeader={false}
                    />
                    {modified && (
                      <div className="mt-2 flex justify-end">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={handleResetOptions}
                          disabled={
                            isExecuting || Object.keys(options).length === 0
                          }
                          className="text-muted-foreground hover:text-foreground h-7 gap-1 px-2 text-xs"
                          aria-label={t("resetAriaLabel")}
                        >
                          <RotateCcw className="h-3 w-3" />
                          {t("resetToDefaults")}
                        </Button>
                      </div>
                    )}
                  </div>
                </CollapsibleContent>
              )}
            </Collapsible>
          )}

          {/* Main tool layout - variant-specific */}
          {variant === "diff" && (
            <DiffToolLayout
              stepId={workflowStep?.entryId}
              sample={examples[0]}
              onLoadSample={
                examples[0]
                  ? () => requestExample(examples[0]!, false)
                  : undefined
              }
              tool={tool}
              ui={ui}
              options={options}
              exampleInput={exampleInput.value}
              exampleInputSeq={exampleInput.seq}
              onCopy={trackCopy}
              onExecuteReady={handleExecuteReady}
            />
          )}
          {variant === "generator" && (
            <GeneratorToolLayout
              tool={tool}
              ui={ui}
              inputSchema={inputSchema}
              optionsSchema={optionsSchema}
              options={options}
              onOptionsChange={handleOptionsChange}
              generatorInputValues={generatorInputValues}
              onGeneratorInputChange={editGenerator}
              sample={examples[0]}
              onLoadSample={
                examples[0]
                  ? () => requestExample(examples[0]!, false)
                  : undefined
              }
              onReset={resetGenerator}
              onCopy={trackCopy}
              onExecuteReady={handleExecuteReady}
            />
          )}
          {variant === "standard" && !prime && (
            <StandardToolLayout
              key={workflowStep?.entryId}
              step={workflowStep}
              {...(converter && {
                unitSchema: optionsSchema,
                unitText,
                onResetUnits: handleResetOptions,
              })}
              onOptionsChange={handleOptionsChange}
              structuredInput={structuredInput}
              inputSchema={inputSchema}
              tool={tool}
              ui={ui}
              options={options}
              inputLabel={inputLabel}
              outputLabel={outputLabel}
              exampleInput={exampleInput.value}
              exampleInputSeq={exampleInput.seq}
              sampleData={sampleInput}
              sample={examples[0]}
              onLoadSample={
                examples[0]
                  ? () => requestExample(examples[0]!, false)
                  : undefined
              }
              onCopy={trackCopy}
              onExecuteReady={handleExecuteReady}
            />
          )}
        </Workspace>
      </WorkspaceModes>
      <dialog
        ref={confirmReplace}
        aria-labelledby="replace-title"
        className="bg-popover text-popover-foreground fixed inset-0 z-[110] m-auto w-[min(25rem,calc(100%_-_2rem))] rounded-xl border p-5 shadow-lg backdrop:bg-black/50"
        onClose={() => {
          pendingLoad.current = null;
          setPendingConversion(undefined);
        }}
      >
        <h2 id="replace-title" className="mb-5 text-lg font-semibold">
          {reference("replace")}
        </h2>
        {pendingConversion && (
          <p className="mb-4 font-mono text-sm wrap-anywhere">
            {pendingConversion.label}
          </p>
        )}
        <div className="flex flex-wrap justify-end gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => confirmReplace.current?.close()}
          >
            {reference("keep")}
          </Button>
          <Button
            type="button"
            onClick={() => {
              const pending = pendingLoad.current;
              confirmReplace.current?.close();
              if (pendingConversion) applyConversion(pendingConversion);
              else if (pending) loadExample(pending.example, pending.jump);
            }}
          >
            {pendingConversion ? action("calculate") : docs("loadExample")}
          </Button>
        </div>
      </dialog>
      {/* Documentation section */}
      <ToolDocumentation
        toolId={tool.id}
        notes={notes}
        pairId={variant === "diff" ? tool.id : undefined}
        name={tool.name}
        description={tool.description}
        category={tool.category}
        examples={examples}
        onLoadExample={requestExample}
        selectedExample={selectedExample}
        onSelectExample={selectExample}
        inputLanguage={ui.inputLanguage}
        outputLanguage={ui.outputLanguage}
        acceptedFileTypes={
          ui.allowFileUpload && !prime && variant !== "generator"
            ? ui.acceptedFileTypes
            : undefined
        }
        maxFileSize={ui.maxFileSize}
        inputSchema={inputSchema}
        optionsSchema={optionsSchema}
        outputSchema={outputSchema}
      />

      {/* Related tools */}
      {relatedTools.length > 0 && (
        <RelatedTools currentToolId={tool.id} tools={mappedRelatedTools} />
      )}
    </div>
  );

  return (
    <>
      <div className="flex min-w-0 items-center justify-between gap-2 max-sm:-mt-2 max-sm:-mb-3.5 md:gap-5">
        {navigation}
        <QuickHelp
          name={tool.name}
          notes={notes}
          examples={examples}
          hasGuides={hasGuides}
          onLoad={requestExample}
          onView={selectExample}
        />
      </div>
      {heading}
      {workspace}
    </>
  );
}
