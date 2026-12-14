export interface ValidationOutcome {
  valid: boolean;
  diagnostic?: string;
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

export function presentStandardResult(data: Record<string, unknown>): {
  output: string;
  validation: ValidationOutcome | undefined;
} {
  let output: string;
  if (typeof data.output === "string") output = data.output;
  else if (data.output !== undefined) output = JSON.stringify(data.output);
  else if (typeof data.markdown === "string") output = data.markdown;
  else output = JSON.stringify(data, null, 2);
  return { output, validation: getValidationOutcome(data) };
}
