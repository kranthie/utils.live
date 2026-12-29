import { useMemo, useState } from "react";
import type { CsvColumnType, CsvPreview } from "@utils-live/tools/constants";

export interface CsvSelection {
  types: Record<number, CsvColumnType>;
  start: number;
  preview: CsvPreview;
}

export function useCsvColumns(
  id: string,
  input: string,
  settings: Record<string, unknown>,
  initial?: CsvSelection
): {
  options: Record<string, unknown>;
  selection: CsvSelection | undefined;
  onChange: (selection: CsvSelection) => void;
} {
  // These fields can change the identity or interpretation of the columns.
  // Adjusting JSON indentation should leave the selected types intact.
  const scope =
    id === "csv/to-json"
      ? JSON.stringify([
          settings.header !== false,
          settings.delimiter ?? "",
          settings.dynamicTyping !== false,
          settings.trimValues !== false,
          settings.skipEmptyLines !== false,
        ])
      : "";
  const [selection, setSelection] = useState<
    (CsvSelection & { input: string; scope: string }) | undefined
  >(() => (initial ? { ...initial, input, scope } : undefined));
  if (selection && (selection.input !== input || selection.scope !== scope)) {
    setSelection(undefined);
  }

  // Merge only into local execution parameters, never into saved preferences.
  const options = useMemo(
    () =>
      selection
        ? {
            ...settings,
            columnTypes: selection.types,
            previewStart: selection.start,
          }
        : settings,
    [settings, selection]
  );
  return {
    options,
    selection,
    onChange: (change: CsvSelection) =>
      setSelection({ ...change, input, scope }),
  };
}
