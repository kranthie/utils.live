"use client";

import { useEffect, useCallback, useMemo, useRef } from "react";
import type { ToolMeta, ToolUIConfig } from "@utils-live/tools/constants";
import { useTranslations } from "next-intl";
import { ToolLayout } from "@/components/tools/tool-layout";
import { OutputPanel } from "@/components/editor/output-panel";
import { GeneratorOptionsPanel } from "@/components/tools/generator-options-panel";
import { useToolExecution } from "@/hooks/use-tool-execution";
import { presentStandardResult } from "@/lib/tools/standard-result";
import { useIsMobile } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";
import { getToolDownload } from "./utils";
import type { FormattedSchema } from "./utils";

interface GeneratorToolLayoutProps {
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

interface GeneratedArtifact {
  output: string;
  barcode?: { upce: string; upca: string; checkDigit: number };
}

function getOutputText(data: GeneratedArtifact): string {
  return data.output;
}

export function GeneratorToolLayout({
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
  const isMobile = useIsMobile();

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
      const { loadToolById, executeTool } =
        await import("@utils-live/tools/runtime");
      const toolInstance = await loadToolById(tool.id);

      if (!toolInstance) {
        throw new Error(`Tool ${tool.id} not found`);
      }

      const result = await executeTool(toolInstance, structuredInput, opts);

      if (!result.success) {
        throw new Error(result.error?.message ?? "Tool execution failed");
      }

      const data = result.data as Record<string, unknown>;
      const { output } = presentStandardResult(data);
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
      return { output };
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
      } else if (prop.default !== undefined) {
        structuredInput[key] = prop.default;
      }
    }
    return structuredInput;
  }, [inputSchema, generatorInputValues]);

  // Build and execute with structured input
  const handleFormBasedExecute = useCallback(() => {
    const structuredInput = buildStructuredInput();
    const inputJson = JSON.stringify(structuredInput);
    void execute(inputJson, options);
  }, [buildStructuredInput, options, execute]);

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

  const download = useMemo(() => {
    void result; // Recompute timestamp when a new result arrives.
    return getToolDownload(tool.name, ui);
  }, [tool.name, ui, result]);

  const currentResult =
    tool.id === "diagram/upc-e-generator" &&
    result?.sourceInput !== JSON.stringify(buildStructuredInput())
      ? null
      : result;
  const barcode = currentResult?.data?.barcode;

  return (
    <>
      <div
        className={cn(
          "h-[calc(100vh-380px)] max-h-[700px] min-h-[400px]",
          isMobile && "h-[50vh] max-h-[500px] min-h-[300px]"
        )}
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
          mobileStatus={
            isExecuting
              ? t("generating")
              : currentResult &&
                  currentResult.sourceInput ===
                    JSON.stringify(buildStructuredInput()) &&
                  currentResult.sourceOptions === options
                ? t(
                    currentResult.success ? "generatorReady" : "generatorFailed"
                  )
                : undefined
          }
        >
          <GeneratorOptionsPanel
            inputSchema={inputSchemaFormatted}
            optionsSchema={optionsSchemaFormatted}
            inputValues={generatorInputValues}
            optionValues={options}
            onInputChange={onGeneratorInputChange}
            onOptionChange={onOptionsChange}
            isExecuting={isExecuting}
            toolName={tool.name}
          />
          <OutputPanel
            result={
              currentResult && {
                ...currentResult,
                data: currentResult.data?.output,
              }
            }
            rendererType={ui.outputRenderer}
            language={ui.outputLanguage ?? ui.inputLanguage}
            isLoading={isExecuting}
            isAutoMode={false}
            htmlPreviewAllowScripts={ui.htmlPreviewAllowScripts}
            downloadFilename={download.filename}
            downloadMimeType={download.mimeType}
            onCopy={onCopy}
          />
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
