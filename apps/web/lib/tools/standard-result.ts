export interface SourceDiagnostic {
  message: string;
  line: number;
  column: number;
}

export interface ValidationOutcome {
  valid: boolean;
  diagnostic?: string;
  sourceDiagnostics?: SourceDiagnostic[];
}

export function getValidationOutcome(
  data: Record<string, unknown>
): ValidationOutcome | undefined {
  const valid = data.valid ?? data.isValid;
  if (typeof valid !== "boolean") return;
  if (valid) return { valid };
  if (typeof data.error === "string") return { valid, diagnostic: data.error };
  const list = data.errors ?? data.issues;
  if (Array.isArray(list)) {
    for (const entry of list as unknown[]) {
      if (typeof entry === "string") return { valid, diagnostic: entry };
      if (
        entry &&
        typeof entry === "object" &&
        "message" in entry &&
        typeof entry.message === "string" &&
        (!("severity" in entry) || entry.severity === "error")
      )
        return { valid, diagnostic: entry.message };
    }
  }
  return { valid };
}

export function presentStandardResult(
  data: Record<string, unknown>,
  toolId?: string
): {
  output: string;
  validation: ValidationOutcome | undefined;
} {
  let output: string;
  if (typeof data.output === "string") output = data.output;
  else if (
    toolId?.startsWith("color/") &&
    typeof data.original === "string" &&
    typeof data.modified === "string"
  )
    output = [data.original, data.modified].join("\n");
  else if (toolId === "image/image-diff" && typeof data.modified === "string")
    output = data.modified;
  else if (data.output !== undefined) output = JSON.stringify(data.output);
  else if (toolId === "markdown/to-html" && typeof data.html === "string")
    output = data.html;
  else if (
    toolId === "markdown/formatter" &&
    typeof data.formatted === "string"
  )
    output = data.formatted;
  else if (toolId === "markdown/toc-generator" && typeof data.toc === "string")
    output = data.toc;
  else if (
    toolId === "network/curl-builder" &&
    typeof data.command === "string"
  )
    output = data.command;
  else if (typeof data.markdown === "string") output = data.markdown;
  else output = JSON.stringify(data, null, 2);
  const validation = getValidationOutcome(data);
  if (validation && !validation.valid) {
    const locations: unknown[] = Array.isArray(data.sourceDiagnostics)
      ? data.sourceDiagnostics
      : [
          {
            message: validation.diagnostic,
            line: data.line,
            column: data.column,
          },
        ];
    validation.sourceDiagnostics = locations.filter(
      (value): value is SourceDiagnostic => {
        if (!value || typeof value !== "object") return false;
        const { message, line, column } = value as Partial<SourceDiagnostic>;
        return (
          typeof message === "string" &&
          typeof line === "number" &&
          Number.isSafeInteger(line) &&
          line > 0 &&
          typeof column === "number" &&
          Number.isSafeInteger(column) &&
          column > 0
        );
      }
    );
  }
  return { output, validation };
}
