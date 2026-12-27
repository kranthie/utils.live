import type { GoToInput } from "./dual-input-layout";

interface Location {
  pointer: string;
  line: number;
  column: number;
}
export interface SchemaResult {
  valid: boolean;
  errors: { message: string; data: Location; schema: Location }[];
}

export function SchemaReport({
  report,
  onJump,
}: {
  report: SchemaResult;
  onJump: GoToInput;
}): React.ReactElement {
  return (
    <div className="h-full overflow-auto p-3 text-sm wrap-anywhere">
      <p className="font-medium">
        {report.valid
          ? "No issues found for the supported rules."
          : report.errors.length === 50
            ? "Showing the first 50 issues"
            : report.errors.length === 1
              ? "1 issue"
              : report.errors.length + " issues"}
      </p>
      {!report.valid && (
        <ol aria-label="Validation issues" className="mt-1 divide-y">
          {report.errors.map(({ message, data, schema }, index) => (
            <li key={index} className="py-2">
              <p className="editor-error">{message}</p>
              <div className="mt-1 flex flex-wrap gap-x-4">
                {(
                  [
                    ["original", "Data", data],
                    ["modified", "Rule", schema],
                  ] as const
                ).map(([side, label, point]) => (
                  <button
                    key={side}
                    type="button"
                    className="text-primary hover:bg-muted min-h-11 max-w-full cursor-pointer rounded px-1 text-left underline underline-offset-2 sm:min-h-9"
                    onClick={() => onJump(side, point)}
                  >
                    {label} · <code>{point.pointer || "(root)"}</code> · Line{" "}
                    {point.line}, column {point.column}
                  </button>
                ))}
              </div>
            </li>
          ))}
        </ol>
      )}
      <p className="text-muted-foreground mt-2 text-xs">
        Checks common type, property, length, pattern, number and array
        constraints. References and composition rules such as allOf are not
        evaluated.
      </p>
    </div>
  );
}
