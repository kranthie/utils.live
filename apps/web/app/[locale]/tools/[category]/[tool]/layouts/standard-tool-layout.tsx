"use client";

import type { CalendarEntry } from "@/components/tools/calendar-list";

import {
  extractedValues,
  extractionTools,
  selectValues,
  unfiltered,
} from "@/lib/tools/extracted-values";
import { ByteChange } from "@/components/tools/byte-change";
import { artworkTools } from "@/lib/tools/artwork";

import { hasFeedPreview } from "@/lib/tools/feed";
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import dynamic from "next/dynamic";
import { toast } from "sonner";
import {
  parseFields,
  fieldName,
  type SchemaField,
} from "@/lib/tools/form-schema";
import {
  FieldPanel,
  FormPanel,
} from "@/components/tools/generator-options-panel";
import { timeInputKind, timeResults } from "@/lib/tools/time-workspace";
import { analysisFor } from "@/lib/tools/image-workspace";
import { useCsvColumns } from "@/hooks/use-csv-columns";
import { useHydrated } from "@/hooks/use-hydrated";
import type {
  ToolMeta,
  ToolUIConfig,
  CsvPreview,
} from "@utils-live/tools/constants";
import { useTranslations } from "next-intl";
import { ToolLayout } from "@/components/tools/tool-layout";
import { useRouter } from "@/i18n/navigation";
import { CopyButton } from "@/components/shared/copy-button";
import { Button } from "@/components/ui/button";
import { getCsvHandoff } from "@/lib/tools/csv-handoff";
import { codeLanguage, resultFormat } from "@/lib/tools/result-format";
import type { CommonFactors } from "@/components/tools/gcd-steps";
import type { JsonSizeSummary } from "@/components/tools/json-size-report";
import { presentStandardResult } from "@/lib/tools/standard-result";
import { ArrowRight } from "lucide-react";
import {
  useWorkflowReturn,
  type WorkflowInput,
  type WorkflowStep,
} from "@/lib/tools/workflow-return";
import { startToolHandoff, type ToolHandoff } from "@/lib/tools/tool-handoff";
import { ExamplePrompt } from "@/components/editor/example-prompt";
import { InputPanel } from "@/components/editor/input-panel";
import { OutputView } from "@/components/editor/output-view";
import { OutputPanel } from "@/components/editor/output-panel";
import { useToolExecution } from "@/hooks/use-tool-execution";
import { useDebounce } from "@/hooks/use-debounce";
import { getToolDownload, getSampleData } from "./utils";

const UnitWorkspace = dynamic(() =>
  import("@/components/tools/unit-workspace").then((m) => m.UnitWorkspace)
);
const CalendarList = dynamic(() =>
  import("@/components/tools/calendar-list").then((m) => m.CalendarList)
);
const TimeControls = dynamic(() =>
  import("@/components/tools/time-controls").then((m) => m.TimeControls)
);
const PrimeNumberField = dynamic(() =>
  import("@/components/tools/prime-check").then((m) => m.PrimeNumberField)
);
const PrimeCheck = dynamic(() =>
  import("@/components/tools/prime-check").then((m) => m.PrimeCheck)
);
const TimeValues = dynamic(() =>
  import("@/components/tools/time-values").then((m) => m.TimeValues)
);
const PictureInputs = dynamic(() =>
  import("@/components/tools/picture-inputs").then((m) => m.PictureInputs)
);
const ColorInputs = dynamic(() =>
  import("@/components/tools/color-inputs").then((m) => m.ColorInputs)
);

const CsvFilter = dynamic(() =>
  import("@/components/tools/csv-filter").then((m) => m.CsvFilter)
);
const CsvColumnTypes = dynamic(() =>
  import("@/components/tools/csv-column-types").then((m) => m.CsvColumnTypes)
);
const CurlRequestPreview = dynamic(() =>
  import("@/components/tools/curl-request-preview").then(
    (m) => m.CurlRequestPreview
  )
);

const ValueList = dynamic(() =>
  import("@/components/tools/value-list").then((m) => m.ValueList)
);

const GcdSteps = dynamic(() =>
  import("@/components/tools/gcd-steps").then((m) => m.GcdSteps)
);

const JsonSizeReport = dynamic(() =>
  import("@/components/tools/json-size-report").then((m) => m.JsonSizeReport)
);

const JsonExplorer = dynamic(() =>
  import("@/components/tools/json-explorer").then((m) => m.JsonExplorer)
);

const RegexMatches = dynamic(() =>
  import("@/components/tools/regex-workspace").then((m) => m.RegexMatches)
);

interface StandardToolLayoutProps {
  sample?: { title: string; description?: string };
  structuredInput: boolean;
  inputSchema: SchemaField;
  unitSchema?: SchemaField;
  unitText?: boolean;
  onResetUnits?: () => void;
  tool: ToolMeta;
  ui: ToolUIConfig;
  options: Record<string, unknown>;
  onOptionsChange: (values: Record<string, unknown>) => void;
  inputLabel: string;
  outputLabel: string;
  step?: WorkflowStep;
  exampleInput?: string;
  exampleInputSeq?: number;
  sampleData?: string;
  onLoadSample?: (() => void) | undefined;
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

const getOutputText = (
  data: ReturnType<typeof presentStandardResult>
): string => data.output;

export function StandardToolLayout({
  structuredInput,
  inputSchema,
  unitSchema,
  unitText,
  onResetUnits,
  tool,
  ui,
  options: settings,
  onOptionsChange,
  inputLabel,
  outputLabel,
  step,
  exampleInput,
  exampleInputSeq,
  sample,
  sampleData: sampleDataProp,
  onLoadSample,
  onCopy,
  onExecuteReady,
}: StandardToolLayoutProps): React.ReactElement {
  const t = useTranslations("tools.shell");
  const toolsText = useTranslations("tools");
  const router = useRouter();
  const [input, setInput] = useState(step?.input ?? "");
  const ready = useHydrated();
  const [sourceMode, setSourceMode] = useState(false);
  const fields = useTranslations("tools.fields");
  const values = useMemo(
    () => (structuredInput ? parseFields(input) : null),
    [structuredInput, input]
  );
  const clock = useTranslations("tools.clock");
  const [zone, setZone] = useState("");
  const timeKind = timeInputKind(tool.id);
  const dateExtraction = tool.id === "text/date-extractor";
  const clockOutput = dateExtraction || timeResults(tool.id);
  const color = tool.category === "color";
  const picture =
    tool.category === "image" && tool.id !== "image/base64-to-image";
  const picker = tool.id === "image/color-picker-from-image";
  const pictures = useTranslations("tools.picture");
  const [fileRevision, setFileRevision] = useState(0);
  const palette = useTranslations("tools.palette");
  const primeCheck = tool.id === "math/prime-checker";
  const form =
    (primeCheck || picture || color || structuredInput) &&
    !sourceMode &&
    (!structuredInput || values !== null);
  const missing =
    form &&
    values &&
    input &&
    (inputSchema.required ?? []).find((key) => {
      const field = inputSchema.properties?.[key];
      if (!field || field.default !== undefined || field.type === "object")
        return false;
      const value = values[key];
      return (
        ((color || picture) && typeof value === "string" && !value.trim()) ||
        value === undefined ||
        (Array.isArray(value) && !value.length) ||
        (value === "" &&
          ((field.minLength ?? 0) > 0 ||
            ["key", "publicKey", "privateKey", "url", "find", "hash"].includes(
              key
            )))
      );
    });
  const modeSwitch = (primeCheck || picture || color || structuredInput) && (
    <div className="form-toggle" role="group" aria-label={inputLabel}>
      <button
        type="button"
        disabled={!ready}
        aria-pressed={form}
        onClick={() => {
          if (structuredInput && values === null) {
            toast.error(fields("switchError"));
            return;
          }
          setSourceMode(false);
        }}
      >
        {primeCheck
          ? toolsText("primeWorkspace.number")
          : picture
            ? pictures("image")
            : color
              ? palette("color")
              : fields("fields")}
      </button>
      <button
        type="button"
        disabled={!ready}
        aria-pressed={!form}
        onClick={() => setSourceMode(true)}
      >
        {structuredInput ? "JSON" : t("textView")}
      </button>
    </div>
  );
  const csv = useCsvColumns(tool.id, input, settings, step?.columns);
  const { options } = csv;
  const command = useTranslations("tools.command");
  const [single, setSingle] = useState(false);
  const regex = tool.id === "regex/regex-tester";
  const viewer = tool.id === "json/tree-viewer";
  const sizeView = tool.id === "json/size-analyzer";
  const arithmetic = tool.id === "math/gcd-lcm-calculator";
  const listView = extractionTools.includes(tool.id);
  const [valueFilter, setValueFilter] = useState(unfiltered);
  const liveFirst =
    arithmetic ||
    listView ||
    clockOutput ||
    regex ||
    viewer ||
    primeCheck ||
    sizeView;
  const hasViews = liveFirst || tool.id === "json/formatter";
  const [interactive, setInteractive] = useState(
    step?.interactive ?? liveFirst
  );
  const hasInput = !missing && (regex ? input.length > 0 : input.trim() !== "");

  // Load example input when provided.
  // exampleInputSeq changes on every click so the effect re-fires even for the
  // same example content (e.g. user modifies input then clicks Load Example again).
  useEffect(() => {
    if (exampleInput !== undefined && exampleInput !== "") {
      setInput(exampleInput);
      setValueFilter(unfiltered);
    }
  }, [exampleInput, exampleInputSeq]);

  const debouncedInput = useDebounce(input, color || unitSchema ? 95 : 300);

  // All tools run client-side in the browser
  const executeClientTool = useCallback(
    async (
      inputText: string,
      opts?: Record<string, unknown>,
      signal?: AbortSignal
    ) => {
      let data: Record<string, unknown>;
      if (regex) {
        const { runRegex } = await import("@/lib/tools/run-regex");
        data = await runRegex(inputText, opts, signal);
      } else {
        const { loadToolById, executeTool, ToolExecutionError } =
          await import("@utils-live/tools/runtime");

        const toolInstance = await loadToolById(tool.id);

        if (!toolInstance) {
          throw new Error(`Tool ${tool.id} not found`);
        }

        const result = await executeTool(
          toolInstance,
          structuredInput
            ? (JSON.parse(inputText) as unknown)
            : tool.id === "csv/to-json"
              ? {
                  input: inputText,
                  columnTypes: opts?.columnTypes,
                  previewStart: opts?.previewStart ?? 0,
                }
              : { input: inputText },
          opts,
          signal
        );

        if (!result.success) {
          throw new ToolExecutionError(result.error);
        }

        data = result.data as Record<string, unknown>;
      }
      const removal =
        tool.id === "image/exif-remover" &&
        typeof data.bytesRemoved === "number" &&
        Array.isArray(data.removedSections)
          ? {
              bytes: data.bytesRemoved,
              sections: data.removedSections.filter(
                (s): s is string => typeof s === "string"
              ),
            }
          : undefined;
      const pointer =
        tool.id === "json/path-query" && typeof data.pointer === "string"
          ? data.pointer
          : undefined;
      const hasRows =
        pointer !== undefined &&
        data.type === "array" &&
        typeof data.output === "string" &&
        !/^\[\s*\]$/.test(data.output);
      return {
        ...presentStandardResult(data, tool.id),
        detectedFormat: data.detectedFormat,
        analysis: analysisFor(tool.id, data),
        values: extractedValues(tool.id, data),
        commonFactors:
          tool.id === "math/gcd-lcm-calculator"
            ? (data as unknown as CommonFactors)
            : undefined,
        records:
          tool.id === "data/ndjson-parser" && Array.isArray(data.errors)
            ? {
                kept: Number(data.lineCount),
                skipped: data.errors.length,
                diagnostics: (data.errors as { line: number; error: string }[])
                  .slice(0, 4)
                  .map((err) => ({
                    line: err.line,
                    column: 1,
                    message: err.error,
                  })),
              }
            : undefined,
        sizeSummary:
          tool.id === "json/size-analyzer"
            ? (data as unknown as JsonSizeSummary)
            : undefined,
        grid:
          tool.id === "csv/viewer"
            ? {
                columns: data.columns as string[],
                rows: data.rows as string[][],
                total: Number(data.rowCount),
              }
            : undefined,
        filterSummary:
          tool.id === "csv/filter"
            ? {
                count: Number(data.filteredCount),
                total: Number(data.originalCount),
              }
            : undefined,
        commandOneLine:
          tool.id === "network/curl-builder" &&
          typeof data.commandOneLine === "string"
            ? data.commandOneLine
            : undefined,
        primeCheck:
          tool.id === "math/prime-checker"
            ? {
                value: Number(inputText),
                factor:
                  typeof data.smallestFactor === "number"
                    ? data.smallestFactor
                    : undefined,
              }
            : undefined,
        timeData: clockOutput ? data : undefined,
        unitData: unitSchema ? data : undefined,
        matchData: regex ? data : undefined,
        csvPreview:
          tool.id === "csv/to-json" ? (data.preview as CsvPreview) : undefined,
        removal,
        pointer,
        hasRows,
      };
    },
    [tool.id, structuredInput, regex, clockOutput, unitSchema]
  );

  const {
    result: run,
    isExecuting,
    execute,
    reset,
  } = useToolExecution(tool.id, executeClientTool, { getOutputText });
  const selectedValues = useMemo(
    () =>
      interactive && run?.data?.values
        ? selectValues(run.data.values, valueFilter)
        : undefined,
    [interactive, run, valueFilter]
  );
  const result = useMemo(
    () =>
      run && {
        ...run,
        ...(single && run.data?.commandOneLine && run.metadata
          ? {
              metadata: {
                ...run.metadata,
                outputSize: new TextEncoder().encode(run.data.commandOneLine)
                  .length,
              },
            }
          : {}),
        data: selectedValues
          ? selectedValues.map((item) => item.value).join("\n")
          : (single && run.data?.commandOneLine) || run.data?.output,
        validation: run.data?.validation,
      },
    [run, single, selectedValues]
  );

  // Pattern edits can arrive on every keystroke. Start a worker only for
  // the latest complete input and options, including whitespace-only text.
  const regexOptions = useDebounce(regex ? options : null, 160);
  const isDebouncing =
    hasInput &&
    (input !== debouncedInput || (regex && options !== regexOptions));

  // A quick clear and restore can leave the debounced value unchanged.
  // Recheck the current input too, and never run an older value on an option edit.
  useEffect(() => {
    if (hasInput && !isDebouncing) {
      void execute(input, options);
    }
  }, [input, isDebouncing, hasInput, options, execute]);

  // Store latest values in refs to avoid re-render loop
  const inputRef = useRef(input);
  const optionsRef = useRef(options);
  const executeRef = useRef(execute);
  const resetRef = useRef(reset);
  inputRef.current = input;
  optionsRef.current = options;
  executeRef.current = execute;
  resetRef.current = reset;

  const stableExecute = useCallback(() => {
    if (missing || !inputRef.current || (!regex && !inputRef.current.trim()))
      return;
    void executeRef.current(inputRef.current, optionsRef.current);
  }, [regex, missing]);

  const stableReset = useCallback(() => {
    setInput("");
    setValueFilter(unfiltered);
    setFileRevision((n) => n + 1);
    resetRef.current();
  }, []);

  const hasDraft = input.length > 0;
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

  const handleInputChange = useCallback(
    (value: string) => {
      setInput(value);
      if (!value || (!regex && !value.trim())) {
        reset();
      }
    },
    [reset, regex]
  );

  const curl = tool.id === "api/curl-converter";
  const chosenLanguage =
    tool.id === "code/batch-minify"
      ? codeLanguage(options.format)
      : ["code/comment-stripper", "code/syntax-highlighter"].includes(tool.id)
        ? codeLanguage(options.language)
        : undefined;
  const artifact = resultFormat(
    tool.id,
    options,
    result?.data,
    run?.data?.detectedFormat
  );
  const outputLanguage = listView
    ? interactive
      ? "plaintext"
      : "json"
    : (artifact?.language ?? ui.outputLanguage ?? ui.inputLanguage);
  const extension = listView
    ? interactive
      ? "txt"
      : "json"
    : (artifact?.extension ?? ui.downloadFormat);

  // Compute the download filename once per result so the timestamp reflects
  // when the output was produced, not when the component last rendered.
  // Intentional dep on `result`: the identity changes each execution, which
  // is when we want a fresh timestamp. `result` isn't otherwise read here.
  const download = useMemo(() => {
    void result;
    return getToolDownload(
      tool.name,
      { ...ui, downloadFormat: extension },
      outputLanguage
    );
  }, [tool.name, ui, outputLanguage, result, extension]);

  const followUpLabels: Record<string, string> = {
    "math/prime-factorization": t("factorNumber"),
    "feeds/rss-parser":
      tool.id === "feeds/rss-validator" ? toolsText("feed.parse") : "",
    "data/ndjson-parser":
      tool.id === "data/json-to-ndjson" ? toolsText("ndjson.parse") : "",
    "csv/filter": t("filterRows"),
    "csv/to-json": t("convertRows"),
    "json/tree-viewer": t("exploreJson"),
    "json/unflatten": t("restoreJson"),
    "json/minify": sizeView ? toolsText("jsonSize.minify") : "",
    "json/path-query": t("queryJson"),
    "json/json-schema-validator-tool": t("validateExample"),
  };
  const handoff = useMemo<ToolHandoff | undefined>(() => {
    if (
      !result?.success ||
      result.sourceInput !== input ||
      result.sourceOptions !== options ||
      typeof result.data !== "string"
    )
      return;
    if (tool.id === "math/prime-checker" && Number(input) >= 2) {
      return {
        destination: "math/prime-factorization",
        input: String(Number(input)),
        options: {},
      };
    }
    if (tool.id === "feeds/rss-validator" && result.validation?.valid) {
      return { destination: "feeds/rss-parser", input, options: {} };
    }
    if (tool.id === "data/json-to-ndjson" && result.data) {
      return {
        destination: "data/ndjson-parser",
        input: result.data,
        options: {},
      };
    }
    if (tool.id === "json/size-analyzer") {
      return { destination: "json/minify", input, options: {} };
    }
    if (tool.id === "json/flatten") {
      return {
        destination: "json/unflatten",
        input: result.data,
        options: { delimiter: options.delimiter ?? "." },
      };
    }
    if (
      [
        "csv/to-json",
        "data/ndjson-parser",
        "data/json5-to-json",
        "data/ini-to-json",
        "data/hjson-to-json",
        "toml/to-json",
        "xml/to-json",
        "yaml/to-json",
        "json/unflatten",
        "json/remove-nulls",
        "json/minify",
        "json/sort-keys",
      ].includes(tool.id) ||
      hasFeedPreview(tool.id)
    ) {
      return {
        destination: "json/tree-viewer",
        input: result.data,
        options: {},
      };
    }
    if (tool.id === "json/formatter" || tool.id === "json/tree-viewer") {
      return {
        destination: "json/path-query",
        input: tool.id === "json/formatter" ? result.data : input,
        options: { query: "$" },
      };
    }
    if (tool.id === "json/json-schema-generator") {
      return {
        destination: "json/json-schema-validator-tool",
        input: JSON.stringify({ input1: input, input2: result.data }),
        options: {},
      };
    }
    return getCsvHandoff(tool.id, input, result.data, options);
  }, [result, input, options, tool.id]);

  const current =
    !missing &&
    !isExecuting &&
    result?.sourceInput === input &&
    result.sourceOptions === options
      ? result
      : null;
  const records = current?.success ? run?.data?.records : undefined;
  const location = current?.error?.details;
  const sourceDiagnostics =
    current?.validation?.sourceDiagnostics ??
    records?.diagnostics ??
    (!structuredInput &&
    current?.error &&
    location?.line &&
    location.column &&
    Number.isSafeInteger(location.line) &&
    Number.isSafeInteger(location.column) &&
    location.line > 0 &&
    location.column > 0
      ? [
          {
            message: current.error.message,
            line: location.line,
            column: location.column,
          },
        ]
      : undefined);
  const retain =
    tool.category === "json" ||
    tool.category === "csv" ||
    tool.category === "data" ||
    ["toml/to-json", "xml/to-json", "yaml/to-json"].includes(tool.id);
  const snapshot = (): WorkflowInput => ({
    destination: tool.id,
    input,
    options: settings,
    columns: csv.selection,
    interactive,
  });
  useWorkflowReturn(step?.entryId, snapshot);
  function openHandoff(transfer: ToolHandoff): void {
    const fragment = startToolHandoff(
      transfer,
      retain ? snapshot() : undefined
    );
    router.push(`/tools/${transfer.destination}${fragment}`);
  }
  function nextAction(
    transfer: ToolHandoff,
    label: string
  ): React.ReactElement {
    return (
      <div className="flex min-w-0 flex-col items-start gap-1.5 md:ml-auto md:flex-row-reverse md:items-center md:gap-3">
        <Button
          variant="outline"
          size="sm"
          className="min-h-11 max-w-full gap-2 whitespace-normal md:min-h-9"
          onClick={() => openHandoff(transfer)}
        >
          {label}
          <ArrowRight aria-hidden="true" />
        </Button>
        {retain && (
          <span className="text-muted-foreground text-xs leading-5">
            {t("returnInput")}
          </span>
        )}
      </div>
    );
  }
  const textView =
    regex || clockOutput || sizeView || listView || arithmetic
      ? t("reportView")
      : viewer || primeCheck
        ? t("textView")
        : t("formattedView");
  const liveView = arithmetic
    ? toolsText("commonFactors.view")
    : listView
      ? toolsText("extraction.view")
      : sizeView
        ? toolsText("jsonSize.view")
        : primeCheck
          ? toolsText("primeWorkspace.why")
          : clockOutput
            ? clock("values")
            : regex
              ? t("matchesView")
              : t("treeView");
  // View state belongs to the tool, not a particular execution. Keep the
  // switch mounted while the input changes, including during validation errors.
  const viewSwitcher =
    tool.id === "network/curl-builder" ? (
      <OutputView
        first={command("split")}
        second={command("single")}
        active={single}
        onSelect={setSingle}
      />
    ) : (
      hasViews && (
        <OutputView
          first={liveFirst ? liveView : textView}
          second={liveFirst ? textView : liveView}
          active={liveFirst ? !interactive : interactive}
          onSelect={(second) => setInteractive(liveFirst ? !second : second)}
        />
      )
    );
  const interactiveView =
    hasViews &&
    interactive &&
    current?.success &&
    (selectedValues && run?.data?.values ? (
      <ValueList
        values={selectedValues}
        canDeduplicate={
          tool.id.startsWith("markdown/") || tool.id === "text/number-extractor"
        }
        total={run.data.values.length}
        filter={valueFilter}
        onFilter={setValueFilter}
        onCopy={onCopy}
      />
    ) : run?.data?.commonFactors ? (
      <GcdSteps values={run.data.commonFactors} onCopy={onCopy} />
    ) : run?.data?.sizeSummary ? (
      <JsonSizeReport {...run.data.sizeSummary} />
    ) : run?.data?.primeCheck ? (
      <PrimeCheck {...run.data.primeCheck} />
    ) : dateExtraction && run?.data?.timeData ? (
      <CalendarList
        items={run.data.timeData.dates as CalendarEntry[]}
        onCopy={onCopy}
      />
    ) : clockOutput && run?.data?.timeData ? (
      <TimeValues
        id={tool.id}
        data={run.data.timeData}
        options={options}
        zone={zone}
        chooseZone={setZone}
      />
    ) : regex && run?.data?.matchData ? (
      <RegexMatches source={input} data={run.data.matchData} />
    ) : !regex ? (
      <JsonExplorer
        source={
          !viewer &&
          options.sortKeys === true &&
          typeof current.data === "string"
            ? current.data
            : input
        }
        options={viewer ? options : undefined}
      />
    ) : null);
  // Keep the source preview mounted during a type change, including when an
  // invalid override prevents a JSON download.
  const preview =
    (current?.success ? run?.data?.csvPreview : undefined) ??
    csv.selection?.preview;
  const selectedRows =
    current?.success && run?.data?.hasRows ? current.data : undefined;
  const removal = current?.success ? run?.data?.removal : undefined;
  const pointer = current?.success ? run?.data?.pointer : undefined;
  const editors = (
    <>
      {tool.id === "csv/filter" && hasInput && (
        <CsvFilter
          key={exampleInputSeq}
          source={debouncedInput}
          options={options}
          summary={current?.success ? run?.data?.filterSummary : undefined}
          onApply={(filter) => onOptionsChange({ ...options, filter })}
        />
      )}
      {curl && (
        <CurlRequestPreview
          source={input === debouncedInput ? input : ""}
          onApply={handleInputChange}
        />
      )}
      <div
        className={
          primeCheck
            ? "workspace-panels prime-check-panels"
            : timeKind
              ? "workspace-panels time-panels"
              : regex
                ? "workspace-panels regex-panels"
                : "workspace-panels"
        }
      >
        <ToolLayout
          tool={{
            id: tool.id,
            name: tool.name,
            description: tool.description,
            icon: tool.icon ?? "🔧",
            tier: tool.tier,
          }}
          inputLabel={inputLabel}
          outputLabel={outputLabel}
          isGenerator={form}
          isImage={ui.outputRenderer === "image"}
          interactiveOutput={
            primeCheck ||
            ui.outputRenderer === "diagram" ||
            ui.outputRenderer === "json-tree" ||
            ui.outputRenderer === "markdown" ||
            picture ||
            hasFeedPreview(tool.id) ||
            artworkTools.includes(tool.id) ||
            color ||
            tool.id === "csv/viewer" ||
            outputLanguage === "csv" ||
            outputLanguage === "tsv" ||
            (hasViews && interactive)
          }
        >
          {primeCheck && form ? (
            <FieldPanel
              modeSwitch={modeSwitch}
              onLoadSample={onLoadSample}
              hasChanges={input.length > 0}
              onReset={stableReset}
            >
              <PrimeNumberField
                value={input}
                disabled={!ready}
                onChange={handleInputChange}
                error={current?.error?.message}
              />
            </FieldPanel>
          ) : picture && form ? (
            <FieldPanel
              modeSwitch={modeSwitch}
              onLoadSample={onLoadSample}
              hasChanges={input.length > 0}
              onReset={stableReset}
            >
              <PictureInputs
                key={String(exampleInputSeq) + "-" + fileRevision}
                source={input}
                values={values}
                onChange={handleInputChange}
                types={ui.acceptedFileTypes}
                limit={ui.maxFileSize}
                disabled={!ready}
                onResize={
                  tool.id === "image/image-resizer"
                    ? (size, fit) =>
                        onOptionsChange({
                          ...options,
                          ...size,
                          maintainAspectRatio: true,
                          fit,
                        })
                    : undefined
                }
                crop={
                  tool.id === "image/image-cropper"
                    ? {
                        region: {
                          x: Number(options.x ?? 0),
                          y: Number(options.y ?? 0),
                          width: Number(options.width ?? 100),
                          height: Number(options.height ?? 100),
                        },
                        select: (next) =>
                          onOptionsChange({ ...options, ...next }),
                      }
                    : undefined
                }
                point={
                  picker
                    ? { x: Number(options.x ?? 0), y: Number(options.y ?? 0) }
                    : undefined
                }
                onPick={
                  picker
                    ? ({ x, y }) => onOptionsChange({ ...options, x, y })
                    : undefined
                }
              />
            </FieldPanel>
          ) : color && form ? (
            <FieldPanel
              modeSwitch={modeSwitch}
              onLoadSample={onLoadSample}
              hasChanges={input.length > 0}
              onReset={stableReset}
            >
              <ColorInputs
                toolId={tool.id}
                source={input}
                values={values}
                disabled={!ready}
                onChange={handleInputChange}
              />
            </FieldPanel>
          ) : form && values ? (
            <FormPanel
              key={exampleInputSeq}
              modeSwitch={modeSwitch}
              inputSchema={inputSchema}
              inputValues={values}
              onInputChange={(next) =>
                handleInputChange(JSON.stringify(next, null, 2))
              }
              onLoadSample={onLoadSample}
              hasChanges={input.length > 0}
              onReset={stableReset}
            />
          ) : (
            <InputPanel
              extraControls={
                timeKind
                  ? (replace) => (
                      <TimeControls
                        key={exampleInputSeq}
                        kind={timeKind}
                        id={tool.id}
                        options={options}
                        input={input}
                        utcDay={
                          tool.id === "datetime/date-to-words" &&
                          current?.success &&
                          typeof run?.data?.timeData?.utcDate === "string"
                            ? run.data.timeData.utcDate
                            : undefined
                        }
                        onChange={replace}
                      />
                    )
                  : undefined
              }
              modeSwitch={modeSwitch}
              inputSize={current?.metadata?.inputSize}
              sourceDiagnostics={sourceDiagnostics}
              value={input}
              onChange={handleInputChange}
              language={
                structuredInput ? "json" : (chosenLanguage ?? ui.inputLanguage)
              }
              placeholder={t("inputPlaceholder", {
                toolName: tool.name.toLowerCase(),
              })}
              onLoadSample={onLoadSample}
              sampleRevision={exampleInputSeq}
              clearOnFileSelection={tool.id === "image/exif-remover"}
              fileAsDataUrl={picture && !structuredInput}
              allowFileUpload={
                ui.allowFileUpload &&
                !(tool.category === "image" && structuredInput)
              }
              acceptedFileTypes={ui.acceptedFileTypes}
              maxFileSize={ui.maxFileSize}
              sampleData={
                sampleDataProp ?? getSampleData(ui.inputLanguage, tool.category)
              }
            />
          )}
          <OutputPanel
            grid={current?.success ? run?.data?.grid : undefined}
            analysis={current?.success ? run?.data?.analysis : undefined}
            toolId={tool.id}
            empty={
              missing ? (
                <p
                  role="status"
                  className="text-muted-foreground m-auto p-6 text-center text-sm"
                >
                  {fields("missing", {
                    name: fieldName(
                      missing,
                      inputSchema.properties?.[missing] ?? {}
                    ),
                  })}
                </p>
              ) : !hasInput && sample && sampleDataProp ? (
                <ExamplePrompt
                  language={
                    structuredInput
                      ? "json"
                      : (chosenLanguage ?? ui.inputLanguage)
                  }
                  title={sample.title}
                  description={sample.description}
                  input={sampleDataProp}
                  onTry={() => {
                    if (onLoadSample) onLoadSample();
                    else handleInputChange(sampleDataProp);
                  }}
                />
              ) : undefined
            }
            viewSwitcher={viewSwitcher}
            interactiveView={interactiveView}
            resultSummary={
              records ? (
                <div
                  role="status"
                  className="shrink-0 border-b px-3 py-2 text-xs leading-relaxed"
                >
                  <span className="font-medium">
                    {toolsText("ndjson.kept", { count: records.kept })}
                  </span>
                  {records.skipped > 0 && (
                    <span className="text-foreground ml-2 font-medium underline decoration-dotted underline-offset-4">
                      {toolsText("ndjson.skipped", {
                        count: records.skipped,
                        shown: records.diagnostics.length,
                      })}
                    </span>
                  )}
                </div>
              ) : (
                <ByteChange id={tool.id} bytes={current?.metadata} />
              )
            }
            successLabel={
              tool.id === "encoding/bom-remover" &&
              current?.success &&
              typeof current.data === "string"
                ? toolsText("bomFile.removed", {
                    count: input.length - current.data.length,
                  })
                : undefined
            }
            result={current}
            rendererType={ui.outputRenderer}
            language={outputLanguage}
            isLoading={isExecuting || isDebouncing}
            isAutoMode
            htmlPreviewAllowScripts={ui.htmlPreviewAllowScripts}
            downloadFilename={download.filename}
            downloadMimeType={download.mimeType}
            onCopy={onCopy}
          />
        </ToolLayout>
      </div>
      {preview && preview.columns.length > 0 && (
        <CsvColumnTypes
          preview={preview}
          defaultType={settings.dynamicTyping === false ? "text" : "auto"}
          types={csv.selection?.types}
          onChange={csv.onChange}
          error={current?.error?.message}
        />
      )}
      {pointer !== undefined && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          <div
            role="group"
            aria-label="JSON Pointer"
            className="flex min-w-0 flex-wrap items-center gap-2"
          >
            <span>JSON Pointer</span>
            <code className="break-all whitespace-pre-wrap">
              {pointer || t("jsonPathRoot")}
            </code>
            <CopyButton size="sm" value={pointer} />
          </div>
          {selectedRows !== undefined &&
            nextAction(
              { destination: "json/to-csv", input: selectedRows, options: {} },
              t("exportRowsAsCsv")
            )}
        </div>
      )}
      {removal && (
        <p role="status" className="text-muted-foreground mt-2 text-sm">
          {removal.sections.length
            ? t("metadataRemoved", {
                bytes: removal.bytes,
                sections: removal.sections.join(", "),
              })
            : t("noRemovableMetadata")}
          {removal.sections.some((section) =>
            ["EXIF", "eXIf", "ICC", "iCCP"].includes(section)
          ) && " " + t("metadataAppearance")}
        </p>
      )}
      {current &&
        handoff &&
        nextAction(handoff, followUpLabels[handoff.destination]!)}
    </>
  );
  if (!unitSchema) return editors;
  return (
    <UnitWorkspace
      id={tool.id}
      schema={unitSchema}
      options={options}
      onOptionsChange={onOptionsChange}
      text={!!unitText}
      input={input}
      onChange={handleInputChange}
      output={current?.success ? run?.data?.unitData : undefined}
      error={current?.error?.message}
      onLoadSample={onLoadSample}
      onReset={onResetUnits}
      onCopy={onCopy}
    >
      {editors}
    </UnitWorkspace>
  );
}
