"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import dynamic from "next/dynamic";
import type { JsonChange } from "@/components/tools/json-changes";
import { useWorkflowReturn } from "@/lib/tools/workflow-return";
import { useTranslations } from "next-intl";
import type { ToolMeta, ToolUIConfig } from "@utils-live/tools/constants";
import { ToolTier } from "@utils-live/tools/constants";
import {
  DualInputLayout,
  type GoToInput,
} from "@/components/tools/dual-input-layout";
import {
  SchemaReport,
  type SchemaResult,
} from "@/components/tools/schema-report";
import {
  inputPair,
  pairLabels,
  detailModes,
  type DetailMode,
  type DetailedComparison,
} from "@/lib/tools/comparison";
import type { Example } from "@/components/tools/tool-documentation";
import { ExamplePrompt } from "@/components/editor/example-prompt";
import { OutputView } from "@/components/editor/output-view";
import { OutputPanel } from "@/components/editor/output-panel";
import { useToolExecution } from "@/hooks/use-tool-execution";
import { useDebounce } from "@/hooks/use-debounce";
import { cn } from "@/lib/utils";
import { getToolDownload } from "./utils";

const TimePair = dynamic(() =>
  import("@/components/tools/time-pair").then((m) => m.TimePair)
);
const TimeValues = dynamic(() =>
  import("@/components/tools/time-values").then((m) => m.TimeValues)
);
const ComparisonDetail = dynamic(() =>
  import("@/components/renderers/comparison-detail").then(
    (m) => m.ComparisonDetail
  )
);

const JsonChanges = dynamic(() =>
  import("@/components/tools/json-changes").then((mod) => mod.JsonChanges)
);

interface JsonComparison {
  report: string;
  patch: string;
  differences: JsonChange[];
}

const reportText = (data: unknown): string => (data as JsonComparison).report;

const views = ["Lines", "Changes", "JSON Patch"] as const;

interface DiffToolLayoutProps {
  stepId?: string;
  tool: ToolMeta;
  ui: ToolUIConfig;
  options: Record<string, unknown>;
  sample?: Example;
  onLoadSample?: () => void;
  exampleInput?: string;
  exampleInputSeq?: number;
  onCopy?: () => void;
  onExecuteReady: (fns: {
    execute: () => void;
    reset: () => void;
    isExecuting: boolean;
    isDebouncing: boolean;
    hasInput: boolean;
    hasDraft?: boolean;
  }) => void;
}

export function DiffToolLayout({
  stepId,
  tool,
  ui,
  options,
  sample,
  onLoadSample,
  exampleInput,
  exampleInputSeq,
  onCopy,
  onExecuteReady,
}: DiffToolLayoutProps): React.ReactElement {
  const outputText = useTranslations("editor.output");
  const labels = pairLabels(tool.id);
  const [resetRevision, setResetRevision] = useState(0);
  const pkg = tool.id === "code/package-json-merger";
  const [summary, setSummary] = useState(false);
  const shell = useTranslations("tools.shell");
  const modes = useMemo(() => detailModes(tool.id), [tool.id]);
  const [detail, setDetail] = useState<DetailMode | undefined>(modes?.[0]);
  const calendar = modes?.[0] === "values";
  const clock = useTranslations("tools.clock");
  const compare = useTranslations("tools.compare");
  const jsonDiff = tool.id === "json/diff";
  const [view, setView] = useState<(typeof views)[number]>("Lines");
  const validatesData = tool.id === "json/json-schema-validator-tool";
  const navigate = useRef<GoToInput>(null);
  const [input1, setInput1] = useState("");
  const [input2, setInput2] = useState("");

  useWorkflowReturn(stepId, () => ({
    destination: tool.id,
    input: input1 || input2 ? JSON.stringify({ input1, input2 }) : "",
    options,
  }));

  const debouncedInput1 = useDebounce(input1, 300);
  const debouncedInput2 = useDebounce(input2, 300);

  // Load example input when user clicks "Load Example"
  const prevExampleSeqRef = useRef(0);
  useEffect(() => {
    if (
      !exampleInput ||
      !exampleInputSeq ||
      exampleInputSeq === prevExampleSeqRef.current
    )
      return;
    prevExampleSeqRef.current = exampleInputSeq;
    try {
      const pair = inputPair(
        JSON.parse(exampleInput) as Record<string, unknown>
      );
      if (pair) {
        setInput1(pair[0]);
        setInput2(pair[1]);
      }
    } catch {
      // If not JSON, set as input1
      setInput1(exampleInput);
    }
  }, [exampleInput, exampleInputSeq]);

  const executeDiffTool = useCallback(
    async (inputText: string, opts?: Record<string, unknown>) => {
      const { loadToolById, executeTool, ToolExecutionError } =
        await import("@utils-live/tools/runtime");
      const toolInstance = await loadToolById(tool.id);

      if (!toolInstance) {
        throw new Error(`Tool ${tool.id} not found`);
      }

      const parsed = JSON.parse(inputText) as {
        input1: string;
        input2: string;
      };

      let dualInput: Record<string, string>;
      const shape = (
        toolInstance.inputSchema as { shape?: Record<string, unknown> }
      )?.shape;
      if (shape && !("input1" in shape) && "input" in shape) {
        const fieldNames = Object.keys(shape);
        const secondField = fieldNames.find((k) => k !== "input") ?? "second";
        dualInput = { input: parsed.input1, [secondField]: parsed.input2 };
      } else {
        dualInput = { input1: parsed.input1, input2: parsed.input2 };
      }

      const result = await executeTool(toolInstance, dualInput, opts);

      if (!result.success) {
        throw new ToolExecutionError(result.error);
      }

      const data = result.data as Record<string, unknown>;

      if (tool.id === "json/json-schema-validator-tool")
        return data as unknown as SchemaResult;

      if (modes)
        return {
          data,
          report: calendar
            ? (data.output as string)
            : tool.id === "git/git-diff-viewer"
              ? (data.patch as string)
              : JSON.stringify(data, null, 2),
        } satisfies DetailedComparison;
      // For diff renderer, return structured data so DiffViewer gets original/modified
      if (ui.outputRenderer === "diff") {
        if (tool.id === "json/diff" && typeof data.output === "string") {
          // Keep the original documents for line highlighting, but export only
          // the exact report. Parsing it again would round large numbers.
          return {
            original: parsed.input1,
            modified: parsed.input2,
            report: data.output,
            patch: data.patch as string,
            differences: data.differences as JsonChange[],
          };
        }
        return { original: parsed.input1, modified: parsed.input2, ...data };
      }

      if (tool.id === "code/package-json-merger")
        return {
          manifest: data.original as string,
          summary: data.modified as string,
        };
      if (typeof data.output === "string") return data.output;
      if (data.output !== undefined) return JSON.stringify(data.output);
      if (typeof data.markdown === "string") return data.markdown;
      return JSON.stringify(data, null, 2);
    },
    [tool.id, ui.outputRenderer, modes, calendar]
  );

  const { result, isExecuting, execute, reset } = useToolExecution(
    tool.id,
    executeDiffTool,
    { getOutputText: jsonDiff || modes ? reportText : undefined }
  );

  const hasInput = Boolean(input1.trim() && input2.trim());
  const pending = input1 !== debouncedInput1 || input2 !== debouncedInput2;
  const isDebouncing = tool.tier === ToolTier.CLIENT && hasInput && pending;

  // Hide stale downloads immediately, but only serialize once both inputs settle.
  // Returning to the same text after a quick clear must also trigger a new run.
  const combined = useMemo(
    () => (hasInput && !pending ? JSON.stringify({ input1, input2 }) : null),
    [hasInput, pending, input1, input2]
  );
  useEffect(() => {
    if (tool.tier === ToolTier.CLIENT && combined !== null) {
      void execute(combined, options);
    }
  }, [combined, options, tool.tier, execute]);

  const current =
    !isExecuting &&
    result?.sourceInput === combined &&
    result.sourceOptions === options
      ? result
      : null;

  const report =
    validatesData && current?.success
      ? (current.data as SchemaResult)
      : undefined;
  const comparison =
    jsonDiff && current?.success ? (current.data as JsonComparison) : undefined;
  const details =
    modes && current?.success
      ? (current.data as DetailedComparison)
      : undefined;
  const sql =
    detail === "migration" && typeof details?.data.migrationSql === "string"
      ? details.data.migrationSql
      : undefined;
  const patch = view === "JSON Patch" ? comparison?.patch : undefined;
  const merged =
    pkg && current?.success
      ? (current.data as { manifest: string; summary: string })
      : undefined;
  const displayed = useMemo(() => {
    if (details && current) {
      return {
        ...current,
        data: sql ?? details.report,
        metadata:
          sql !== undefined && current.metadata
            ? {
                ...current.metadata,
                outputSize: new TextEncoder().encode(sql).length,
              }
            : current.metadata,
      };
    }
    if (merged && current) {
      const data = summary ? merged.summary : merged.manifest;
      return {
        ...current,
        data,
        metadata: current.metadata && {
          ...current.metadata,
          outputSize: new TextEncoder().encode(data).length,
        },
      };
    }
    if (report && current)
      return {
        ...current,
        validation: {
          valid: report.valid,
          diagnostic: report.errors[0]?.message,
        },
      };
    if (!current || patch === undefined) return current;
    return {
      ...current,
      data: patch,
      metadata: current.metadata && {
        ...current.metadata,
        outputSize: new TextEncoder().encode(patch).length,
      },
    };
  }, [current, patch, report, merged, summary, sql, details]);

  // Store latest values in refs to avoid re-render loop
  const input1Ref = useRef(input1);
  const input2Ref = useRef(input2);
  const optionsRef = useRef(options);
  const executeRef = useRef(execute);
  const resetRef = useRef(reset);
  input1Ref.current = input1;
  input2Ref.current = input2;
  optionsRef.current = options;
  executeRef.current = execute;
  resetRef.current = reset;

  const stableExecute = useCallback(() => {
    if (input1Ref.current.trim() && input2Ref.current.trim()) {
      const combined = JSON.stringify({
        input1: input1Ref.current,
        input2: input2Ref.current,
      });
      void executeRef.current(combined, optionsRef.current);
    }
  }, []);

  const stableReset = useCallback(() => {
    setResetRevision((n) => n + 1);
    setInput1("");
    setInput2("");
    resetRef.current();
  }, []);

  const hasDraft = input1.length > 0 || input2.length > 0;
  // Report execution state to parent
  useEffect(() => {
    onExecuteReady({
      execute: stableExecute,
      reset: stableReset,
      isExecuting,
      isDebouncing,
      hasInput,
      hasDraft,
    });
  }, [
    isExecuting,
    isDebouncing,
    hasInput,
    hasDraft,
    onExecuteReady,
    stableExecute,
    stableReset,
  ]);

  const handleInput1Change = useCallback(
    (value: string) => {
      setInput1(value);
      if (!value.trim()) {
        reset();
      }
    },
    [reset]
  );

  const handleInput2Change = useCallback(
    (value: string) => {
      setInput2(value);
      if (!value.trim()) {
        reset();
      }
    },
    [reset]
  );

  const download = useMemo(() => {
    void result; // Recompute timestamp when a new result arrives.
    if (sql !== undefined)
      return { filename: "migration-draft.sql", mimeType: "application/sql" };
    if (pkg)
      return summary
        ? {
            filename: "merge-summary.md",
            mimeType: "text/markdown;charset=utf-8",
          }
        : { filename: "package.json", mimeType: "application/json" };
    if (patch !== undefined) {
      return {
        filename: "json-diff.patch.json",
        mimeType: "application/json-patch+json",
      };
    }
    return getToolDownload(tool.name, ui);
  }, [tool.name, ui, result, patch, pkg, summary, sql]);

  const viewSwitcher = modes ? (
    <>
      <div
        className="flex shrink-0 flex-wrap items-center border-b px-1 sm:px-3"
        role="group"
        aria-label={shell("outputView")}
      >
        {modes.map((mode) => (
          <button
            key={mode}
            type="button"
            aria-pressed={detail === mode}
            className="text-muted-foreground hover:text-primary aria-pressed:border-primary aria-pressed:text-primary min-h-11 cursor-pointer border-b-2 border-transparent px-2 text-[13px] font-medium sm:px-3 md:min-h-9"
            onClick={() => setDetail(mode)}
          >
            {mode === "report"
              ? tool.id === "git/git-diff-viewer"
                ? "Patch"
                : shell("reportView")
              : mode === "values"
                ? clock("values")
                : compare(mode)}
            {mode === "changes" &&
              Array.isArray(details?.data.differences) &&
              " (" + details.data.differences.length + ")"}
          </button>
        ))}
      </div>
      {sql !== undefined && (
        <p className="bg-muted/50 text-muted-foreground border-b px-3 py-2 text-xs leading-relaxed">
          {compare("check")}
        </p>
      )}
    </>
  ) : pkg ? (
    <OutputView
      first="package.json"
      second={shell("reportView")}
      active={summary}
      onSelect={setSummary}
    />
  ) : (
    jsonDiff && (
      <div
        className="flex shrink-0 flex-wrap items-center border-b px-1 sm:px-3"
        role="group"
        aria-label="Output view"
      >
        {views.map((name) => (
          <button
            key={name}
            type="button"
            aria-pressed={view === name}
            onClick={() => setView(name)}
            className="text-muted-foreground hover:text-primary aria-pressed:border-primary aria-pressed:text-primary min-h-11 cursor-pointer border-b-2 border-transparent px-2 text-[13px] font-medium sm:px-3 md:min-h-9"
          >
            {name}
            {name === "Changes" &&
              comparison &&
              ` (${comparison.differences.length})`}
          </button>
        ))}
        {comparison && (
          <span className="text-muted-foreground ml-auto hidden text-xs sm:inline">
            {patch === undefined
              ? "Copy or download the change report"
              : "Apply this patch to Original to get Modified"}
          </span>
        )}
      </div>
    )
  );

  return (
    <div className="flex flex-col gap-4">
      {calendar ? (
        <TimePair
          revision={(exampleInputSeq ?? 0) + resetRevision}
          duration={tool.id === "datetime/duration-calculator"}
          values={[input1, input2]}
          onFirstChange={handleInput1Change}
          onSecondChange={handleInput2Change}
          labels={labels}
        />
      ) : (
        <div className="h-[35vh] max-h-[400px] min-h-[250px] md:h-[calc(50vh-200px)]">
          <DualInputLayout
            navigationRef={navigate}
            revision={(exampleInputSeq ?? 0) + resetRevision}
            originalLabel={labels[0] === "Original" ? undefined : labels[0]}
            modifiedLabel={labels[1] === "Modified" ? undefined : labels[1]}
            originalValue={input1}
            modifiedValue={input2}
            onOriginalChange={handleInput1Change}
            onModifiedChange={handleInput2Change}
            language={ui.inputLanguage}
            allowFileUpload={ui.allowFileUpload}
            acceptedFileTypes={ui.acceptedFileTypes}
            maxFileSize={ui.maxFileSize}
          />
        </div>
      )}

      <section
        id="panel-output"
        aria-label={outputText("title")}
        tabIndex={-1}
        className={cn(
          "focus-visible:ring-ring min-h-[200px] min-w-0 scroll-mt-20 rounded-lg focus-visible:ring-2",
          modes ||
            pkg ||
            jsonDiff ||
            ui.outputRenderer === "diff" ||
            ui.outputLanguage === "csv" ||
            validatesData ||
            tool.id === "feeds/feed-merger" ||
            !hasDraft
            ? "h-[clamp(338px,44vh,500px)]"
            : "h-[30vh] max-h-[350px] md:h-[calc(50vh-200px)] md:max-h-[400px]"
        )}
      >
        <OutputPanel
          toolId={tool.id}
          empty={
            !hasDraft && sample && onLoadSample ? (
              <ExamplePrompt
                title={sample.title}
                description={sample.description}
                input={inputPair(sample.input)?.[0] ?? ""}
                language={ui.inputLanguage}
                onTry={onLoadSample}
              />
            ) : !hasInput && hasDraft ? (
              <div className="text-muted-foreground flex h-full items-center justify-center p-4 text-sm">
                {(!input1.trim() ? labels[0] : labels[1]) +
                  " · " +
                  outputText("enterInputInstant")}
              </div>
            ) : undefined
          }
          result={displayed}
          viewSwitcher={viewSwitcher}
          interactiveView={
            details && detail === "values" ? (
              <TimeValues id={tool.id} data={details.data} options={options} />
            ) : details &&
              detail &&
              detail !== "report" &&
              detail !== "migration" ? (
              <ComparisonDetail
                mode={detail}
                data={details.data}
                original={input1}
                modified={input2}
              />
            ) : report ? (
              <SchemaReport
                report={report}
                onJump={(side, point) => navigate.current?.(side, point)}
              />
            ) : (
              view === "Changes" &&
              comparison && <JsonChanges changes={comparison.differences} />
            )
          }
          rendererType={
            modes || patch !== undefined ? "code" : ui.outputRenderer
          }
          language={
            sql !== undefined
              ? "sql"
              : pkg && summary
                ? "markdown"
                : (ui.outputLanguage ?? ui.inputLanguage)
          }
          isLoading={isExecuting || isDebouncing}
          isAutoMode={tool.tier === ToolTier.CLIENT}
          htmlPreviewAllowScripts={ui.htmlPreviewAllowScripts}
          downloadFilename={download.filename}
          downloadMimeType={download.mimeType}
          onCopy={onCopy}
        />
      </section>
    </div>
  );
}
