import {
  markStep,
  rememberSource,
  restoreStep,
  type WorkflowInput,
} from "./workflow-return";

export interface ToolHandoff {
  destination: string;
  input: string;
  options: Record<string, unknown>;
}

let pending:
  | { fragment: string; value: ToolHandoff; linked: boolean }
  | undefined;
let expiry: ReturnType<typeof setTimeout> | undefined;

export function startToolHandoff(
  value: ToolHandoff,
  source?: WorkflowInput
): string {
  clearTimeout(expiry);
  const fragment = "#transfer-" + crypto.randomUUID();
  pending = {
    fragment,
    value,
    linked: source ? rememberSource(source) : false,
  };
  expiry = setTimeout(() => {
    pending = undefined;
  }, 60_000);
  return fragment;
}

export function takeToolHandoff(
  destination: string,
  fragment: string
): (WorkflowInput & { entryId?: string }) | undefined {
  if (
    !pending ||
    pending.fragment !== fragment ||
    pending.value.destination !== destination
  )
    return restoreStep(destination);
  const { value, linked } = pending;
  pending = undefined;
  clearTimeout(expiry);
  if (linked) return { ...value, entryId: markStep(true) };
  return value;
}
