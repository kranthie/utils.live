"use client";

import type { ReactElement } from "react";
import { useHydrated } from "@/hooks/use-hydrated";

export function StartupNotice({
  page,
  open,
}: {
  page: string;
  open: string;
}): ReactElement {
  return (
    <div
      id="startup-notice"
      data-ready={useHydrated() || undefined}
      style={{ display: "none" }}
      role="status"
    >
      {page}
      <a href="?" target="_blank" rel="noopener noreferrer">
        {open}
      </a>
    </div>
  );
}
