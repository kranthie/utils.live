"use client";

import { useHydrated } from "@/hooks/use-hydrated";
import type { Holiday } from "@/components/tools/calendar-list";

import { artworkTools, liveArtwork } from "@/lib/tools/artwork";

import { isFeedGenerator } from "@/lib/tools/feed";
import dynamic from "next/dynamic";
import { Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { identifierValues } from "@/lib/tools/identifier-values";
import {
  hasReferenceList,
  referenceList,
  type ReferenceListData,
} from "@/lib/tools/reference-list";
import { OutputChoices } from "@/components/editor/output-view";
import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import type { ToolMeta, ToolUIConfig } from "@utils-live/tools/constants";
import { useTranslations } from "next-intl";
import { ToolLayout } from "@/components/tools/tool-layout";
import { OutputPanel } from "@/components/editor/output-panel";
import { ExamplePrompt } from "@/components/editor/example-prompt";
import {
  isCssDesigner,
  cssExample,
  type CssExample,
} from "@/lib/tools/css-example";
import type { CanvasSettings } from "@/components/tools/css-preview";
import {
  FieldPanel,
  FormPanel,
} from "@/components/tools/generator-options-panel";
import { useToolExecution } from "@/hooks/use-tool-execution";
import { resultFormat } from "@/lib/tools/result-format";
import { presentStandardResult } from "@/lib/tools/standard-result";
import { getToolDownload } from "./utils";
import type { FormattedSchema } from "./utils";

const CssFields = dynamic(() =>
  import("@/components/tools/css-fields").then((m) => m.CssFields)
);
const CssPreview = dynamic(() =>
  import("@/components/tools/css-preview").then((m) => m.CssPreview)
);

const ReferenceList = dynamic(() =>
  import("@/components/tools/reference-list").then((m) => m.ReferenceList)
);

const IdentifierList = dynamic(() =>
  import("@/components/tools/identifier-list").then((m) => m.IdentifierList)
);

interface GeneratorToolLayoutProps {
  sample?: {
    title: string;
    description?: string;
    input: string | Record<string, unknown>;
  };
  onLoadSample?: () => void;
  onReset: () => void;
  tool: ToolMeta;
  ui: ToolUIConfig;
  inputSchema: Record<string, unknown>;
  optionsSchema: Record<string, unknown>;
  options: Record<string, unknown>;
  onOptionsChange: (options: Record<string, unknown>) => void;
  generatorInputValues: Record<string, unknown>;
  onGeneratorInputChange: (values: Record<string, unknown>) => void;
  onCopy?: () => void;
  onExecuteReady: (fns: {
    execute: () => void;
    reset: () => void;
    isExecuting: boolean;
    isDebouncing: boolean;
    hasInput: boolean;
  }) => void;
}

const HolidayFields = dynamic(() =>
  import("@/components/tools/holiday-fields").then((m) => m.HolidayFields)
);
const CalendarList = dynamic(() =>
  import("@/components/tools/calendar-list").then((m) => m.CalendarList)
);
interface GeneratedArtifact {
  output: string;
  values?: string[];
  reference?: ReferenceListData;
  holidays?: Holiday[];
  design?: CssExample;
  barcode?: { upce: string; upca: string; checkDigit: number };
}

function getOutputText(data: GeneratedArtifact): string {
  return data.output;
}

export function GeneratorToolLayout({
  sample,
  onLoadSample,
  onReset,
  tool,
  ui,
  inputSchema,
  optionsSchema,
  options,
  onOptionsChange,
  generatorInputValues,
  onGeneratorInputChange,
  onCopy,
  onExecuteReady,
}: GeneratorToolLayoutProps): React.ReactElement {
  const t = useTranslations("tools.shell");
  const batch = useTranslations("tools.batch");
  const ref = useTranslations("tools.lookup");
  const [view, setView] = useState(0);
  const lookup = hasReferenceList(tool.id);
  const designId = isCssDesigner(tool.id) ? tool.id : undefined;
  const feed = isFeedGenerator(tool.id);
  const calendar = tool.id === "datetime/holiday-lookup";
  const hydrated = useHydrated();
  const [clientYear] = useState(() => new Date().getFullYear());
  // The exported schema may predate a New Year in the user's time zone.
  const nowYear =
    calendar && !hydrated
      ? Number(
          (inputSchema.properties as Record<string, { default?: number }>).year
            ?.default ?? clientYear
        )
      : clientYear;
  const [choice, setChoice] = useState<{ items: Holiday[]; month: string }>();
  const art = liveArtwork(tool.id);
  const needsText =
    tool.id === "diagram/qr-code-generator" && !generatorInputValues.text;
  const live = lookup || !!designId || feed || art || calendar;
  const [canvas, setCanvas] = useState<CanvasSettings>({});
  const identifiers = tool.category === "identifiers";

  const executeFormBasedTool = useCallback(
    async (
      inputText: string,
      opts?: Record<string, unknown>
    ): Promise<GeneratedArtifact> => {
      let structuredInput: Record<string, unknown>;
      try {
        structuredInput = JSON.parse(inputText) as Record<string, unknown>;
      } catch {
        structuredInput = {};
      }

      // All tools run client-side in the browser
      const { loadToolById, executeTool, ToolExecutionError } =
        await import("@utils-live/tools/runtime");
      const toolInstance = await loadToolById(tool.id);

      if (!toolInstance) {
        throw new Error(`Tool ${tool.id} not found`);
      }

      const result = await executeTool(toolInstance, structuredInput, opts);

      if (!result.success) {
        throw new ToolExecutionError(result.error);
      }

      const data = result.data as Record<string, unknown>;
      if (isCssDesigner(tool.id)) {
        const design = cssExample(tool.id, data);
        return { output: design.css, design };
      }
      const { output } = presentStandardResult(data, tool.id);
      if (tool.id === "datetime/holiday-lookup")
        return { output, holidays: data.holidays as Holiday[] };
      if (hasReferenceList(tool.id))
        return { output, reference: referenceList(data) };
      if (
        tool.id === "diagram/upc-e-generator" &&
        typeof data.upce === "string" &&
        typeof data.upca === "string" &&
        typeof data.checkDigit === "number"
      ) {
        return {
          output,
          barcode: {
            upce: data.upce,
            upca: data.upca,
            checkDigit: data.checkDigit,
          },
        };
      }
      return {
        output,
        values: identifierValues(tool.id, output, structuredInput),
      };
    },
    [tool.id]
  );

  const { result, isExecuting, execute, reset } = useToolExecution(
    tool.id,
    executeFormBasedTool,
    { getOutputText }
  );

  // Helper to build structured input from generator form values
  const buildStructuredInput = useCallback((): Record<string, unknown> => {
    const inputSchemaProps = (inputSchema.properties ?? {}) as Record<
      string,
      Record<string, unknown>
    >;
    const structuredInput: Record<string, unknown> = {};

    for (const [key, prop] of Object.entries(inputSchemaProps)) {
      if (generatorInputValues[key] !== undefined) {
        structuredInput[key] = generatorInputValues[key];
      } else if (calendar && key === "year") {
        structuredInput[key] = nowYear;
      } else if (prop.default !== undefined) {
        structuredInput[key] = prop.default;
      }
    }
    return structuredInput;
  }, [inputSchema, generatorInputValues, calendar, nowYear]);

  // Build and execute with structured input
  const handleFormBasedExecute = useCallback(() => {
    const structuredInput = buildStructuredInput();
    const inputJson = JSON.stringify(structuredInput);
    void execute(inputJson, options);
  }, [buildStructuredInput, options, execute]);

  // Sync deterministic previews as the form changes.
  // Keep explicit execution for generators with random or expensive results.
  useEffect(() => {
    if (!live || needsText) return;
    const timer = setTimeout(
      handleFormBasedExecute,
      feed || art || calendar ? 130 : 0
    );
    return () => clearTimeout(timer);
  }, [live, needsText, feed, art, calendar, handleFormBasedExecute]);

  // Store latest values in refs to avoid re-render loop
  const handleFormBasedExecuteRef = useRef(handleFormBasedExecute);
  const resetRef = useRef(reset);
  handleFormBasedExecuteRef.current = handleFormBasedExecute;
  resetRef.current = reset;

  const stableExecute = useCallback(() => {
    handleFormBasedExecuteRef.current();
  }, []);

  const stableReset = useCallback(() => {
    resetRef.current();
  }, []);

  useEffect(() => {
    onExecuteReady({
      execute: stableExecute,
      reset: stableReset,
      isExecuting,
      isDebouncing: false,
      hasInput: true,
    });
  }, [isExecuting, onExecuteReady, stableExecute, stableReset]);

  const inputSchemaFormatted = inputSchema as unknown as FormattedSchema;
  const optionsSchemaFormatted = optionsSchema as unknown as FormattedSchema;
  // Hide irrelevant fields without discarding the values the user entered.
  const idType = generatorInputValues.type ?? "uuid-v4";
  const hidden =
    tool.id === "identifiers/bulk-id-generator" &&
    (idType === "uuid-v4" || idType === "uuid-v7")
      ? "length"
      : tool.id === "identifiers/uuid-v5-generator" &&
          generatorInputValues.namespace !== "custom"
        ? "customNamespace"
        : undefined;
  const fields = hidden
    ? {
        ...inputSchemaFormatted,
        properties: Object.fromEntries(
          Object.entries(inputSchemaFormatted.properties).filter(
            ([name]) => name !== hidden
          )
        ),
      }
    : inputSchemaFormatted;

  const currentResult =
    !needsText &&
    !isExecuting &&
    result?.sourceInput === JSON.stringify(buildStructuredInput()) &&
    result.sourceOptions === options
      ? result
      : null;
  const barcode = currentResult?.data?.barcode;
  const ids = currentResult?.data?.values;
  const report = currentResult?.data?.reference;
  const holidays = currentResult?.data?.holidays;
  const month =
    choice && choice.items === holidays && view === 0
      ? choice.month
      : undefined;
  const chooseMonth = (next?: string): void => {
    setView(0);
    setChoice(next && holidays ? { items: holidays, month: next } : undefined);
  };
  const rows = report?.entries ?? holidays ?? ids;
  const json = rows && view === 2;
  // Changing views reformats the same run. Never regenerate random values
  // or parse a numeric identifier as a JavaScript number.
  const jsonOutput = useMemo(
    () => (json ? JSON.stringify(rows, null, 2) : undefined),
    [rows, json]
  );
  const design = currentResult?.data?.design;
  const html = !!designId && view === 2;
  const alternate = html ? design?.html : jsonOutput;
  const artifact = resultFormat(tool.id, generatorInputValues);
  const outputLanguage = html
    ? "html"
    : json
      ? "json"
      : (artifact?.language ?? ui.outputLanguage ?? ui.inputLanguage);
  const extension = html
    ? undefined
    : json
      ? "json"
      : (artifact?.extension ?? ui.downloadFormat);
  const download = useMemo(() => {
    void result;
    return getToolDownload(
      tool.name,
      { ...ui, downloadFormat: extension },
      outputLanguage
    );
  }, [tool.name, ui, outputLanguage, result, extension]);
  const readyToRun =
    !currentResult &&
    (result ||
      Object.keys(generatorInputValues).length > 0 ||
      Object.keys(options).length > 0);

  const rendered = (
    <OutputPanel
      toolId={tool.id}
      successLabel={
        report &&
        ref("count", { count: report.entries.length, total: report.total })
      }
      empty={
        live && !needsText ? undefined : !live && readyToRun ? (
          <div className="text-muted-foreground flex h-full flex-col items-center justify-center gap-3 overflow-auto p-3 text-center text-sm">
            <p>{batch("ready")}</p>
            <Button
              type="button"
              onClick={stableExecute}
              disabled={isExecuting}
            >
              <Play aria-hidden />
              {batch("update")}
            </Button>
          </div>
        ) : sample && onLoadSample ? (
          <ExamplePrompt
            title={sample.title}
            description={sample.description}
            language="json"
            input={JSON.stringify(sample.input, null, 2)}
            onTry={onLoadSample}
          />
        ) : undefined
      }
      viewSwitcher={
        (rows || designId) && (
          <OutputChoices
            choices={
              designId
                ? [t("previewLabel"), "CSS", "HTML"]
                : [batch("list"), t("textView"), batch("json")]
            }
            active={view}
            onSelect={(next) => {
              setChoice(undefined);
              setView(next);
            }}
          />
        )
      }
      interactiveView={
        view === 0 &&
        (design ? (
          <CssPreview
            example={design}
            settings={canvas}
            onChange={setCanvas}
            onCopy={onCopy}
          />
        ) : holidays ? (
          <CalendarList
            key={month}
            items={
              month
                ? holidays.filter((item) => item.date.slice(5, 7) === month)
                : holidays
            }
            onCopy={onCopy}
            onShowAll={month ? () => chooseMonth() : undefined}
          />
        ) : report ? (
          <ReferenceList
            key={currentResult?.sourceInput}
            entries={report.entries}
            onReset={onReset}
            onCopy={onCopy}
          />
        ) : (
          ids && <IdentifierList key={ids.length} values={ids} />
        ))
      }
      result={
        currentResult && {
          ...currentResult,
          data: alternate ?? currentResult.data?.output,
          metadata:
            alternate && currentResult.metadata
              ? {
                  ...currentResult.metadata,
                  outputSize: new TextEncoder().encode(alternate).length,
                }
              : currentResult.metadata,
        }
      }
      rendererType={extension === "txt" ? "code" : ui.outputRenderer}
      language={outputLanguage}
      isLoading={!needsText && (isExecuting || (live && !currentResult))}
      isAutoMode={live}
      htmlPreviewAllowScripts={ui.htmlPreviewAllowScripts}
      downloadFilename={download.filename}
      downloadMimeType={download.mimeType}
      onCopy={onCopy}
    />
  );
  if (lookup)
    return (
      <section
        id="panel-output"
        aria-label={t("outputLabel")}
        tabIndex={-1}
        className="workspace-panels reference-output min-w-0 scroll-mt-20"
      >
        {rendered}
      </section>
    );

  return (
    <>
      <div
        className={
          identifiers
            ? "workspace-panels identifier-panels" +
              (Object.keys(fields.properties).length <= 2
                ? " short-fields"
                : "")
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
          inputLabel={t("configureLabel")}
          outputLabel={t("outputLabel")}
          isGenerator
          interactiveOutput={
            !!designId ||
            feed ||
            calendar ||
            artworkTools.includes(tool.id) ||
            tool.category === "color" ||
            ui.outputRenderer === "markdown" ||
            ui.outputRenderer === "diagram" ||
            ui.outputRenderer === "json-tree"
          }
          isImage={ui.outputRenderer === "image"}
        >
          {calendar ? (
            <FieldPanel
              onReset={() => {
                chooseMonth();
                onReset();
              }}
              onLoadSample={onLoadSample}
              hasChanges={
                !!month || Object.keys(generatorInputValues).length > 0
              }
            >
              <HolidayFields
                values={generatorInputValues}
                onChange={onGeneratorInputChange}
                holidays={holidays}
                month={month}
                choose={chooseMonth}
                now={nowYear}
              />
            </FieldPanel>
          ) : designId ? (
            <FieldPanel
              onReset={onReset}
              onLoadSample={onLoadSample}
              hasChanges={Object.keys(generatorInputValues).length > 0}
            >
              <CssFields
                toolId={designId}
                schema={fields}
                values={generatorInputValues}
                onChange={onGeneratorInputChange}
              />
            </FieldPanel>
          ) : (
            <FormPanel
              inputSchema={fields}
              optionsSchema={optionsSchemaFormatted}
              inputValues={generatorInputValues}
              optionValues={options}
              onInputChange={onGeneratorInputChange}
              onOptionChange={onOptionsChange}
              isExecuting={!feed && !art && isExecuting}
              onReset={onReset}
              onLoadSample={onLoadSample}
              hasChanges={
                !!(
                  Object.keys(generatorInputValues).length ||
                  Object.keys(options).length ||
                  result
                )
              }
            />
          )}
          {rendered}
        </ToolLayout>
      </div>
      {barcode && (
        <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-sm">
          {[
            ["UPC-E", barcode.upce],
            ["UPC-A", barcode.upca],
            [t("checkDigit"), String(barcode.checkDigit)],
          ].map(([label, value]) => (
            <div key={label}>
              <dt className="text-muted-foreground">{label}</dt>
              <dd className="font-mono select-all">{value}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  );
}
