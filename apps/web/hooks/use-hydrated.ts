"use client";

import { useSyncExternalStore } from "react";

const subscribe = (): (() => void) => () => {};

// Render the same controls on the server and first client render. Enable
// actions when their handlers are attached, without waiting for Monaco.
export function useHydrated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
}
