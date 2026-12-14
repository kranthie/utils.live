export interface ToolHandoff {
  destination: string;
  input: string;
  options: Record<string, unknown>;
}

let pending: { fragment: string; value: ToolHandoff } | undefined;
let expiry: ReturnType<typeof setTimeout> | undefined;

export function startToolHandoff(value: ToolHandoff): string {
  clearTimeout(expiry);
  const fragment = "#transfer-" + crypto.randomUUID();
  pending = { fragment, value };
  expiry = setTimeout(() => {
    pending = undefined;
  }, 60_000);
  return fragment;
}

export function takeToolHandoff(
  destination: string,
  fragment: string
): ToolHandoff | undefined {
  if (
    !pending ||
    pending.fragment !== fragment ||
    pending.value.destination !== destination
  )
    return;
  const { value } = pending;
  pending = undefined;
  clearTimeout(expiry);
  return value;
}
