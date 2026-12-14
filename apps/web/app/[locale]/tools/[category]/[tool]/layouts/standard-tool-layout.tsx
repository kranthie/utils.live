"use client";

import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import type { ToolMeta, ToolUIConfig } from "@utils-live/tools/constants";
import { useTranslations } from "next-intl";
import { ToolLayout } from "@/components/tools/tool-layout";
import { useRouter } from "@/i18n/navigation";
import { Button } from "@/components/ui/button";
import { getCsvHandoff } from "@/lib/tools/csv-handoff";
import { startToolHandoff } from "@/lib/tools/tool-handoff";
import { InputPanel } from "@/components/editor/input-panel";
import { OutputPanel } from "@/components/editor/output-panel";
import { useToolExecution } from "@/hooks/use-tool-execution";
import { useDebounce } from "@/hooks/use-debounce";
import { useIsMobile } from "@/hooks/use-media-query";
import { cn } from "@/lib/utils";
import { getFileExtension, getSampleData } from "./utils";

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
      const { getToolById, executeTool } = await import("@utils-live/tools");

      const toolInstance = getToolById(tool.id);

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
      if (typeof data.output === "string") return data.output;
      if (data.output !== undefined) return JSON.stringify(data.output);
      if (typeof data.markdown === "string") return data.markdown;
      return JSON.stringify(data, null, 2);
    },
    [tool.id, structuredInput]
  );

  const { result, isExecuting, execute, reset } = useToolExecution(
    tool.id,
    executeClientTool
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
  const downloadFilename = useMemo(() => {
    void result;
    const slug = tool.name.toLowerCase().replace(/\s+/g, "-");
    const ext = getFileExtension(ui.outputLanguage ?? ui.inputLanguage);
    return `${slug}-output-${Date.now()}${ext}`;
  }, [tool.name, ui.outputLanguage, ui.inputLanguage, result]);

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
        >
          <InputPanel
            value={input}
            onChange={handleInputChange}
            language={structuredInput ? "json" : ui.inputLanguage}
            placeholder={t("inputPlaceholder", {
              toolName: tool.name.toLowerCase(),
            })}
            onLoadSample={onLoadSample}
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
            result={result}
            rendererType={ui.outputRenderer}
            language={ui.outputLanguage ?? ui.inputLanguage}
            isLoading={isExecuting}
            isAutoMode
            htmlPreviewAllowScripts={ui.htmlPreviewAllowScripts}
            downloadFilename={downloadFilename}
            onCopy={onCopy}
          />
        </ToolLayout>
      </div>
      {handoff && (
        <div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              const fragment = startToolHandoff(handoff);
              router.push(`/tools/${handoff.destination}${fragment}`);
            }}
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
