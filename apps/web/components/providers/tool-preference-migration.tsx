"use client";

import { useEffect } from "react";
import { migrateLegacyPreferences } from "@/lib/tools/tool-preferences";

export function ToolPreferenceMigration(): null {
  useEffect(() => {
    void migrateLegacyPreferences();
  }, []);
  return null;
}
