import { startToolHandoff, type ToolHandoff } from "./tool-handoff";

export interface UnitQuery extends ToolHandoff {
  options: { from: string; to: string };
  label: string;
}

export function toolForCard<T extends object>({
  tool,
  conversion,
}: {
  tool: T;
  conversion?: UnitQuery;
}): T & { conversion?: UnitQuery } {
  return conversion ? { ...tool, conversion } : tool;
}

let active: { id: string; receive: (query: UnitQuery) => void } | undefined;

// Navigating to the already open tool leaves the editor mounted. Give it
// the same draft protection as a sample instead of discarding the input.
export function receiveUnitQueries(
  id: string,
  receive: (query: UnitQuery) => void
): () => void {
  const listener = { id, receive };
  active = listener;
  return () => {
    if (active === listener) active = undefined;
  };
}

export function openUnitQuery(
  query: UnitQuery,
  push: (path: string) => void
): void {
  if (active?.id === query.destination) {
    active.receive(query);
    return;
  }
  const { destination, input, options } = query;
  push(
    "/tools/" + destination + startToolHandoff({ destination, input, options })
  );
}
