import type { ToolHandoff } from "./tool-handoff";

export function getCsvHandoff(
  toolId: string,
  input: string,
  output: string,
  options: Record<string, unknown>
): ToolHandoff | undefined {
  const delimiter =
    typeof options.delimiter === "string" ? options.delimiter : ",";
  if (toolId === "csv/viewer" && input.trim()) {
    return {
      destination: "csv/filter",
      input,
      options: { header: true, delimiter, filter: "" },
    };
  }
  if (toolId === "csv/filter" && output.trim()) {
    return {
      destination: "csv/to-json",
      input: output,
      options: {
        header: options.header !== false,
        delimiter,
        dynamicTyping: false,
        trimValues: false,
      },
    };
  }
}
