"use client";

import type { ToolError } from "@utils-live/tools";
import { isAssetLoadError } from "@/lib/release-recovery";
import { useState, useCallback, useRef, useEffect } from "react";

interface ToolResult<T> {
  success: boolean;
  data?: T;
  sourceInput?: string;
  sourceOptions?: Record<string, unknown> | undefined;
  error?: {
    code: string;
    message: string;
    details?: {
      line?: number;
      column?: number;
      path?: string;
    };
  };
  metadata?: {
    executionTime: number;
    inputSize: number;
    outputSize: number;
  };
}

type ExecutionStatus = "idle" | "executing" | "success" | "error";

interface UseToolExecutionOptions<T> {
  getOutputText?: (data: T) => string;
  /**
   * Callback when execution starts
   */
  onStart?: () => void;
  /**
   * Callback when execution succeeds
   */
  onSuccess?: (result: ToolResult<unknown>) => void;
  /**
   * Callback when execution fails
   */
  onError?: (error: Error) => void;
  /**
   * Debounce delay in ms for auto-execution
   * @default 300
   */
  debounceDelay?: number;
}

interface UseToolExecutionReturn<T> {
  /**
   * Current execution result
   */
  result: ToolResult<T> | null;
  /**
   * Current execution status
   */
  status: ExecutionStatus;
  /**
   * Whether execution is in progress
   */
  isExecuting: boolean;
  /**
   * Error from the last execution
   */
  error: Error | null;
  /**
   * Execute the tool with given input and options
   */
  execute: (input: string, options?: Record<string, unknown>) => Promise<void>;
  /**
   * Reset the execution state
   */
  reset: () => void;
}

/**
 * Hook for executing tools and managing execution state.
 * Supports both client-side and server-side tool execution.
 */
export function useToolExecution<T = unknown>(
  _toolId: string,
  executeFn: (
    input: string,
    options?: Record<string, unknown>,
    signal?: AbortSignal
  ) => Promise<T> | T,
  options: UseToolExecutionOptions<T> = {}
): UseToolExecutionReturn<T> {
  const { onStart, onSuccess, onError, getOutputText } = options;

  const [result, setResult] = useState<ToolResult<T> | null>(null);
  const [status, setStatus] = useState<ExecutionStatus>("idle");
  const [error, setError] = useState<Error | null>(null);

  const executionIdRef = useRef(0);

  const activeRun = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      executionIdRef.current++;
      activeRun.current?.abort();
    },
    [_toolId]
  );

  const execute = useCallback(
    async (
      input: string,
      toolOptions?: Record<string, unknown>
    ): Promise<void> => {
      const currentExecutionId = ++executionIdRef.current;
      activeRun.current?.abort();
      const controller = new AbortController();
      activeRun.current = controller;
      const startTime = performance.now();

      setStatus("executing");
      setError(null);
      onStart?.();

      try {
        // Execute the tool
        const data = await Promise.resolve(
          executeFn(input, toolOptions, controller.signal)
        );

        // Check if this execution is still current
        if (currentExecutionId !== executionIdRef.current) {
          return;
        }

        const executionTime = performance.now() - startTime;
        const outputStr = getOutputText
          ? getOutputText(data)
          : typeof data === "string"
            ? data
            : JSON.stringify(data);

        const toolResult: ToolResult<T> = {
          success: true,
          data,
          sourceInput: input,
          sourceOptions: toolOptions,
          metadata: {
            executionTime,
            inputSize: new TextEncoder().encode(input).length,
            outputSize: new TextEncoder().encode(outputStr).length,
          },
        };

        setResult(toolResult);
        setStatus("success");
        onSuccess?.(toolResult as ToolResult<unknown>);
      } catch (err) {
        // Check if this execution is still current
        if (currentExecutionId !== executionIdRef.current) {
          return;
        }

        const executionTime = performance.now() - startTime;
        // Handle both Error instances and plain ToolError objects ({ code, message })
        const isToolError =
          typeof err === "object" &&
          err !== null &&
          "code" in err &&
          "message" in err &&
          typeof (err as { code: unknown }).code === "string" &&
          typeof (err as { message: unknown }).message === "string";

        const issue = isToolError ? (err as ToolError) : undefined;
        const error =
          err instanceof Error ? err : new Error(issue?.message ?? String(err));
        const code = isAssetLoadError(error)
          ? "ASSET_LOAD_ERROR"
          : (issue?.code ?? "EXECUTION_ERROR");
        // The status region supplies its own localized context. Show the
        // parser message once and retain the engine's editor coordinates.
        const message =
          code === "EXEC_FAILED"
            ? error.message.replace(/^Execution failed: /, "") || error.message
            : error.message;
        const toolResult: ToolResult<T> = {
          success: false,
          sourceInput: input,
          sourceOptions: toolOptions,
          error: {
            code,
            message,
            ...(issue?.line && {
              details: { line: issue.line, column: issue.column },
            }),
          },
          metadata: {
            executionTime,
            inputSize: new TextEncoder().encode(input).length,
            outputSize: 0,
          },
        };

        setResult(toolResult);
        setError(error);
        setStatus("error");
        onError?.(error);
      }
    },
    [executeFn, onStart, onSuccess, onError, getOutputText]
  );

  const reset = useCallback(() => {
    executionIdRef.current++;
    activeRun.current?.abort();
    setResult(null);
    setStatus("idle");
    setError(null);
  }, []);

  return {
    result,
    status,
    isExecuting: status === "executing",
    error,
    execute,
    reset,
  };
}
