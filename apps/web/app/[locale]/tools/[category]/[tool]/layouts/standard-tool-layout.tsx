"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import type { ToolMeta, ToolUIConfig } from "@utils-live/tools/constants";
import { useTranslations } from "next-intl";
import { ToolLayout } from "@/components/tools/tool-layout";
import { useRouter } from "@/i18n/navigation";
import { CopyButton } from "@/components/shared/copy-button";
import { Button } from "@/components/ui/button";
import { getCsvHandoff } from "@/lib/tools/csv-handoff";
import { presentStandardResult } from "@/lib/tools/standard-result";
import { startToolHandoff, type ToolHandoff } from "@/lib/tools/tool-handoff";
import { InputPanel } from "@/components/editor/input-panel";
import { OutputPanel } from "@/components/editor/output-panel";
import { useToolExecution } from "@/hooks/use-tool-execution";
import { useDebounce } from "@/hooks/use-debounce";
import { useIsMobile } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";
import { getToolDownload, getSampleData } from "./utils";

interface StandardToolLayoutProps {
  structuredInput: boolean;
  tool: ToolMeta;
  ui: ToolUIConfig;
  options: Record<string, unknown>;
  inputLabel: string;
  outputLabel: string;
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
  }) => void;
}

const getOutputText = (
  data: ReturnType<typeof presentStandardResult>
): string => data.output;

export function StandardToolLayout({
  structuredInput,
  tool,
  ui,
  options,
  inputLabel,
  outputLabel,
  exampleInput,
  exampleInputSeq,
  sampleData: sampleDataProp,
  onLoadSample,
  onCopy,
  onExecuteReady,
}: StandardToolLayoutProps): React.ReactElement {
  const t = useTranslations("tools.shell");
  const outputText = useTranslations("editor.output");
  const router = useRouter();
  const isMobile = useIsMobile();
  const [input, setInput] = useState("");

  // Load example input when provided.
  // exampleInputSeq changes on every click so the effect re-fires even for the
  // same example content (e.g. user modifies input then clicks Load Example again).
  useEffect(() => {
    if (exampleInput !== undefined && exampleInput !== "") {
      setInput(exampleInput);
    }
  }, [exampleInput, exampleInputSeq]);

  const debouncedInput = useDebounce(input, 300);

  // All tools run client-side in the browser
  const executeClientTool = useCallback(
    async (
      inputText: string,
      opts?: Record<string, unknown>,
      signal?: AbortSignal
    ) => {
      const { loadToolById, executeTool } =
        await import("@utils-live/tools/runtime");

      const toolInstance = await loadToolById(tool.id);

      if (!toolInstance) {
        throw new Error(`Tool ${tool.id} not found`);
      }

      const result = await executeTool(
        toolInstance,
        structuredInput
          ? (JSON.parse(inputText) as unknown)
          : { input: inputText },
        opts,
        signal
      );

      if (!result.success) {
        throw new Error(result.error?.message ?? "Tool execution failed");
      }

      const data = result.data as Record<string, unknown>;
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
      return { ...presentStandardResult(data), removal, pointer, hasRows };
    },
    [tool.id, structuredInput]
  );

  const {
    result: run,
    isExecuting,
    execute,
    reset,
  } = useToolExecution(tool.id, executeClientTool, { getOutputText });
  const result = useMemo(
    () =>
      run && {
        ...run,
        data: run.data?.output,
        validation: run.data?.validation,
      },
    [run]
  );

  // Track debounce state
  const isDebouncing = input.trim() !== "" && input !== debouncedInput;

  // Auto-execute on input change
  useEffect(() => {
    if (debouncedInput.trim()) {
      void execute(debouncedInput, options);
    }
  }, [debouncedInput, options, execute]);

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
    if (!inputRef.current.trim()) return;
    void executeRef.current(inputRef.current, optionsRef.current);
  }, []);

  const stableReset = useCallback(() => {
    setInput("");
    resetRef.current();
  }, []);

  // Report execution state to parent
  useEffect(() => {
    onExecuteReady({
      execute: stableExecute,
      reset: stableReset,
      isExecuting,
      isDebouncing,
      hasInput: input.trim() !== "",
    });
  }, [
    isExecuting,
    isDebouncing,
    input,
    onExecuteReady,
    stableExecute,
    stableReset,
  ]);

  const handleInputChange = useCallback(
    (value: string) => {
      setInput(value);
      if (!value.trim()) {
        reset();
      }
    },
    [reset]
  );

  // Compute the download filename once per result so the timestamp reflects
  // when the output was produced, not when the component last rendered.
  // Intentional dep on `result`: the identity changes each execution, which
  // is when we want a fresh timestamp. `result` isn't otherwise read here.
  const download = useMemo(() => {
    void result;
    return getToolDownload(tool.name, ui);
  }, [tool.name, ui, result]);

  const handoff = useMemo(() => {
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
    return getCsvHandoff(tool.id, input, result.data, options);
  }, [result, input, options, tool.id]);

  const current =
    !isExecuting &&
    result?.sourceInput === input &&
    result.sourceOptions === options
      ? result
      : null;
  function openHandoff(transfer: ToolHandoff): void {
    const fragment = startToolHandoff(transfer);
    router.push(`/tools/${transfer.destination}${fragment}`);
  }
  const selectedRows =
    current?.success && run?.data?.hasRows ? current.data : undefined;
  const removal = current?.success ? run?.data?.removal : undefined;
  const pointer = current?.success ? run?.data?.pointer : undefined;
  let mobileStatus: string | undefined;
  if (current?.validation) {
    mobileStatus = outputText(
      current.validation.valid ? "validInput" : "invalidInput"
    );
    if (current.validation.diagnostic)
      mobileStatus += ". " + current.validation.diagnostic;
  } else if (current?.error) {
    mobileStatus = outputText("statusFailed", {
      message: current.error.message,
    });
  }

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
          inputLabel={inputLabel}
          outputLabel={outputLabel}
          mobileStatus={mobileStatus}
        >
          <InputPanel
            sourceDiagnostics={current?.validation?.sourceDiagnostics}
            value={input}
            onChange={handleInputChange}
            language={structuredInput ? "json" : ui.inputLanguage}
            placeholder={t("inputPlaceholder", {
              toolName: tool.name.toLowerCase(),
            })}
            onLoadSample={onLoadSample}
            clearOnFileSelection={tool.id === "image/exif-remover"}
            fileAsDataUrl={tool.category === "image" && !structuredInput}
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
          <OutputPanel
            result={
              tool.id === "image/exif-remover" ||
              tool.id === "json/path-query" ||
              tool.id === "json/to-csv"
                ? current
                : result
            }
            rendererType={ui.outputRenderer}
            language={ui.outputLanguage ?? ui.inputLanguage}
            isLoading={isExecuting}
            isAutoMode
            htmlPreviewAllowScripts={ui.htmlPreviewAllowScripts}
            downloadFilename={download.filename}
            downloadMimeType={download.mimeType}
            onCopy={onCopy}
          />
        </ToolLayout>
      </div>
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
          {selectedRows !== undefined && (
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                openHandoff({
                  destination: "json/to-csv",
                  input: selectedRows,
                  options: {},
                })
              }
            >
              {t("exportRowsAsCsv")}
            </Button>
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
      {handoff && (
        <div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => openHandoff(handoff)}
          >
            {handoff.destination === "math/prime-factorization"
              ? t("factorNumber")
              : handoff.destination === "csv/filter"
                ? t("filterRows")
                : t("convertRows")}
          </Button>
        </div>
      )}
    </>
  );
}
