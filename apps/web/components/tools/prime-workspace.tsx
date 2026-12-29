"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronRight, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { CopyButton } from "@/components/shared/copy-button";
import { DownloadButton } from "@/components/shared/download-button";
import { Input } from "@/components/ui/input";
import { useIsMobile } from "@/hooks/use-media-query";
import { useHydrated } from "@/hooks/use-hydrated";
import { useToolExecution } from "@/hooks/use-tool-execution";
import { PrimeTree } from "./prime-tree";

import type { PrimeSample } from "@/lib/tools/get-tool";
import { cn } from "@/lib/utils";

type PrimeResult = PrimeSample["data"];
interface PrimeWorkspaceProps {
  sample?: PrimeSample;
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

const toolId = "math/prime-factorization";
const samples = ["84", "360", "1024", "2027"];

async function calculate(
  input: string,
  _options?: Record<string, unknown>,
  signal?: AbortSignal
): Promise<PrimeResult> {
  const { loadToolById, executeTool } =
    await import("@utils-live/tools/runtime");
  const tool = await loadToolById(toolId);
  if (!tool) throw new Error("Prime factorization unavailable");
  signal?.throwIfAborted();
  const result = await executeTool<PrimeResult>(
    tool,
    { input },
    undefined,
    signal
  );
  if (!result.success) throw new Error(result.error.message);
  return result.data;
}

function PrimeResultView({
  result,
}: {
  result: PrimeResult;
}): React.ReactElement {
  const t = useTranslations("tools.primeWorkspace");
  const counts = new Map<number, number>();
  for (const factor of result.factors)
    counts.set(factor, (counts.get(factor) ?? 0) + 1);
  const divisors = [...counts.values()].reduce(
    (n, exponent) => n * (exponent + 1),
    1
  );
  const number = result.factors.reduce((n, factor) => n * factor, 1);
  return (
    <div className="space-y-4 p-2.5 pb-4 sm:p-5">
      <div
        className="output-status-success space-y-1 pt-2 text-center"
        role="status"
      >
        <div className="text-foreground flex flex-wrap items-baseline justify-center gap-x-1.5 text-[clamp(1.25rem,6.4vw,1.75rem)] font-semibold tracking-tight tabular-nums">
          {result.factors.length === 1 ? (
            <span className="text-primary">
              {t("prime", { value: number })}
            </span>
          ) : (
            <>
              <span>{number} =</span>
              {[...counts].map(([value, exponent], index) => (
                <span key={value} className="text-primary whitespace-nowrap">
                  {index > 0 && "× "}
                  {value}
                  {exponent > 1 && (
                    <>
                      <span className="sr-only">^</span>
                      <sup className="text-[60%]">{exponent}</sup>
                    </>
                  )}
                </span>
              ))}
            </>
          )}
        </div>
        <p className="text-muted-foreground text-sm">
          {result.factors.length > 1 && (
            <span>
              {t("summary", {
                count: result.factors.length,
                distinct: counts.size,
              })}
              <span className="hidden min-[360px]:inline"> · </span>
            </span>
          )}
          <span className="block min-[360px]:inline">
            {t("divisors", { count: divisors })}
          </span>
        </p>
      </div>
      <PrimeTree factors={result.factors} />
    </div>
  );
}

function Calculator({
  sample,
  exampleInput,
  onCopy,
  onExecuteReady,
}: PrimeWorkspaceProps): React.ReactElement {
  const t = useTranslations("tools.primeWorkspace");
  const actions = useTranslations("common.actions");
  const output = useTranslations("editor.output");
  const ready = useHydrated();
  const mobile = useIsMobile();
  const [showSteps, setShowSteps] = useState<boolean>();
  const expanded = showSteps ?? !mobile;
  const initial = exampleInput || sample?.input || "";
  const [input, setInput] = useState(initial);
  const published = sample?.input === input ? sample.data : undefined;
  const field = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const { execute, reset, result, isExecuting } = useToolExecution(
    toolId,
    calculate
  );
  const current = result?.sourceInput === input ? result : null;
  const data = current ? current.data : published;
  const error = current?.error?.message;
  const hasInput = !!input.trim();
  const run = useCallback(() => {
    clearTimeout(timer.current);
    if (input.trim()) void execute(input);
  }, [input, execute]);
  const clear = useCallback(() => {
    clearTimeout(timer.current);
    reset();
    setInput("");
    field.current?.focus();
  }, [reset]);
  useEffect(() => {
    if (!hasInput || published) return;
    timer.current = setTimeout(run, 160);
    return () => clearTimeout(timer.current);
  }, [run, hasInput, published]);
  useEffect(() => {
    onExecuteReady({
      execute: run,
      reset: clear,
      isExecuting,
      isDebouncing: hasInput && !isExecuting && !current && !published,
      hasInput,
      hasDraft: hasInput && input !== initial,
    });
  }, [
    onExecuteReady,
    run,
    clear,
    isExecuting,
    hasInput,
    current,
    input,
    initial,
    published,
  ]);

  function update(value: string): void {
    if (value === input) return;
    reset();
    setInput(value);
  }

  return (
    <div className="grid min-w-0 items-start gap-3 md:grid-cols-[minmax(17rem,2fr)_minmax(0,3fr)] md:gap-5">
      <section
        className="bg-card min-w-0 rounded-2xl border px-4 pt-4 pb-2 shadow-xs sm:px-5 sm:pt-5"
        aria-label={t("number")}
      >
        <label
          htmlFor="prime-number"
          className="mb-2 block text-sm font-semibold"
        >
          {t("number")}
        </label>
        <div className="relative">
          <Input
            ref={field}
            id="prime-number"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            spellCheck={false}
            disabled={!ready}
            value={input}
            className="bg-muted h-12 rounded-xl pr-11 font-mono text-lg"
            aria-invalid={!!error}
            aria-describedby={error ? "prime-error" : undefined}
            onChange={(e) => update(e.target.value)}
            onPaste={(event) => {
              // A single-line input would silently join separate numbers.
              const text = event.clipboardData.getData("text/plain");
              if (!/[\r\n]/.test(text)) return;
              event.preventDefault();
              const field = event.currentTarget;
              field.setRangeText(
                text.replace(/[\r\n]+/g, " "),
                field.selectionStart ?? 0,
                field.selectionEnd ?? 0,
                "end"
              );
              update(field.value);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.ctrlKey && !e.metaKey) run();
            }}
          />
          {input && (
            <button
              type="button"
              disabled={!ready}
              onClick={clear}
              aria-label={actions("clear")}
              className="text-muted-foreground hover:text-foreground absolute inset-y-0 right-0 grid w-11 cursor-pointer place-items-center rounded-xl"
            >
              <X aria-hidden="true" className="size-4" />
            </button>
          )}
        </div>
        {error && (
          <p
            id="prime-error"
            role="alert"
            className="text-destructive mt-2 text-sm wrap-anywhere"
          >
            {error}
          </p>
        )}
        <div
          role="group"
          aria-label={t("samples")}
          className="my-3 flex flex-wrap items-center gap-1.5"
        >
          <span className="text-muted-foreground mr-1 text-sm">{t("try")}</span>
          {samples.map((value) => (
            <button
              key={value}
              type="button"
              disabled={!ready}
              className="bg-accent text-accent-foreground hover:bg-brand/15 aria-pressed:border-primary/50 min-h-11 min-w-11 cursor-pointer rounded-lg border border-transparent px-2 font-mono text-[13px] font-semibold"
              onClick={() => update(value)}
              aria-pressed={value === input}
            >
              {value}
            </button>
          ))}
        </div>
        {data && (
          <div className="border-t pt-1">
            <button
              type="button"
              disabled={!ready}
              aria-expanded={ready ? expanded : undefined}
              aria-controls="prime-steps"
              onClick={() => setShowSteps(!expanded)}
              className="group text-muted-foreground hover:text-foreground flex min-h-11 w-full cursor-pointer items-center gap-1.5 rounded-lg text-sm font-medium"
            >
              <ChevronRight
                className="size-4 group-aria-expanded:rotate-90"
                aria-hidden="true"
              />
              {t("steps")}
            </button>
            <ol
              id="prime-steps"
              className={cn(
                "bg-muted mb-2 max-h-80 space-y-1 overflow-auto rounded-xl p-3 font-mono text-sm wrap-anywhere",
                showSteps === undefined
                  ? "max-md:hidden"
                  : !expanded && "hidden"
              )}
            >
              {data.output
                .split("\n")
                .slice(2)
                .map((step) => (
                  <li key={step}>{step}</li>
                ))}
            </ol>
          </div>
        )}
      </section>
      <section
        className="bg-card min-w-0 overflow-hidden rounded-2xl border shadow-xs"
        aria-label={t("result")}
      >
        <div className="bg-muted flex min-h-14 flex-wrap items-center justify-between gap-2 border-b px-3 py-1.5 sm:px-4">
          <h2 className="text-sm font-semibold sm:text-base">{t("result")}</h2>
          {data && (
            <fieldset
              disabled={!ready}
              key={data.output}
              className="flex items-center gap-1"
            >
              <DownloadButton
                content={data.output}
                filename="prime-factorization.txt"
                size="sm"
                className="text-muted-foreground min-h-11 w-11 border-transparent bg-transparent"
              />
              <CopyButton
                value={data.output}
                label={output("copy")}
                size="sm"
                onCopy={onCopy}
                className="min-h-11 gap-1.5 rounded-xl text-[13px] font-semibold"
              />
            </fieldset>
          )}
        </div>
        {data ? (
          <PrimeResultView key={data.output} result={data} />
        ) : (
          <p
            role="status"
            className="text-muted-foreground grid min-h-40 place-items-center p-5 text-center text-sm"
          >
            {hasInput && !error ? t("busy") : t("empty")}
          </p>
        )}
      </section>
    </div>
  );
}

// Reapply a handoff or documentation example even when its text hasn't changed.
export function PrimeWorkspace(props: PrimeWorkspaceProps): React.ReactElement {
  return <Calculator key={props.exampleInputSeq} {...props} />;
}
