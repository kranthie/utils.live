import { z } from "zod";
import { parseTable, protectBoundary } from "./table-lines";
import { fenceLines, markdownContent } from "./document-lines";
import { defineTool } from "../../core/define-tool";
import { ToolTier } from "../../types";

const alignmentEnum = z.enum(["left", "center", "right"]);

const inputSchema = z.object({
  input: z.string().describe("Markdown string containing tables to format"),
});

const outputSchema = z.object({
  output: z.string().describe("Formatted markdown with aligned tables"),
  tablesFormatted: z.number().describe("Number of tables formatted"),
});

const optionsSchema = z.object({
  alignment: z
    .array(alignmentEnum)
    .optional()
    .describe("Column alignment to apply (overrides existing)"),
  padding: z
    .number()
    .int()
    .min(0)
    .max(4)
    .default(1)
    .describe("Spaces of padding around cell content"),
});

type Input = z.infer<typeof inputSchema>;
type Output = z.infer<typeof outputSchema>;
type Options = z.infer<typeof optionsSchema>;
type Alignment = z.infer<typeof alignmentEnum>;

/**
 * Creates separator string based on alignment and width.
 */
function createSeparator(
  alignment: Alignment,
  width: number,
  padding: number
): string {
  const pad = " ".repeat(padding);

  switch (alignment) {
    case "left": {
      const dashes = "-".repeat(Math.max(2, width - 1));
      return `${pad}:${dashes}${pad}`;
    }
    case "center": {
      const dashes = "-".repeat(Math.max(1, width - 2));
      return `${pad}:${dashes}:${pad}`;
    }
    case "right": {
      const dashes = "-".repeat(Math.max(2, width - 1));
      return `${pad}${dashes}:${pad}`;
    }
  }
}

/**
 * Pads cell content to specified width.
 */
function padCell(
  content: string,
  width: number,
  alignment: Alignment,
  padding: number
): string {
  const pad = " ".repeat(padding);
  const totalWidth = width;
  const contentLen = content.length;
  const spacesNeeded = totalWidth - contentLen;

  if (spacesNeeded <= 0) {
    return `${pad}${content}${pad}`;
  }

  switch (alignment) {
    case "left":
      return `${pad}${content}${" ".repeat(spacesNeeded)}${pad}`;
    case "right":
      return `${pad}${" ".repeat(spacesNeeded)}${content}${pad}`;
    case "center": {
      const leftSpaces = Math.floor(spacesNeeded / 2);
      const rightSpaces = spacesNeeded - leftSpaces;
      return `${pad}${" ".repeat(leftSpaces)}${content}${" ".repeat(rightSpaces)}${pad}`;
    }
  }
}

/**
 * Formats a parsed table with proper alignment and padding.
 */
function formatTable(
  table: NonNullable<ReturnType<typeof parseTable>>,
  options: Options
): string[] {
  const { alignments } = table;
  const padding = options.padding ?? 1;
  // With zero padding, a trailing unpaired backslash would escape the
  // separator inserted after the cell. Include its protective space in width.
  const headers = padding ? table.headers : table.headers.map(protectBoundary);
  const rows = padding
    ? table.rows
    : table.rows.map((row) => row.map(protectBoundary));

  // Determine column count
  const columnCount = rows.reduce(
    (max, row) => Math.max(max, row.length),
    headers.length
  );

  // Apply custom alignments if provided
  const finalAlignments: Alignment[] = [];
  for (let i = 0; i < columnCount; i++) {
    finalAlignments.push(options.alignment?.[i] ?? alignments[i] ?? "left");
  }

  // Calculate column widths
  const widths: number[] = [];
  for (let i = 0; i < columnCount; i++) {
    const headerWidth = (headers[i] ?? "").length;
    const maxRowWidth = rows.reduce(
      (max, row) => Math.max(max, row[i]?.length ?? 0),
      0
    );
    widths.push(Math.max(3, headerWidth, maxRowWidth));
  }

  // Format header row
  const headerCells = [];
  for (let i = 0; i < columnCount; i++) {
    const width = widths[i] ?? 3;
    const alignment = finalAlignments[i] ?? "left";
    headerCells.push(padCell(headers[i] ?? "", width, alignment, padding));
  }
  const headerRow = `|${headerCells.join("|")}|`;

  // Format separator row
  const separatorCells = [];
  for (let i = 0; i < columnCount; i++) {
    const width = widths[i] ?? 3;
    const alignment = finalAlignments[i] ?? "left";
    separatorCells.push(createSeparator(alignment, width, padding));
  }
  const separatorRow = `|${separatorCells.join("|")}|`;

  // Format data rows
  const dataRows = rows.map((row) => {
    const cells = [];
    for (let i = 0; i < columnCount; i++) {
      const width = widths[i] ?? 3;
      const alignment = finalAlignments[i] ?? "left";
      cells.push(padCell(row[i] ?? "", width, alignment, padding));
    }
    return `|${cells.join("|")}|`;
  });

  return [headerRow, separatorRow, ...dataRows];
}

/**
 * Formats markdown tables in the input string.
 */
function execute(input: Input, options?: Options): Output {
  const body = markdownContent(input.input);
  const prefix = input.input.slice(0, input.input.length - body.length);
  const endings = body.match(/\r\n|\n/g) ?? [];
  const lines = body.split(/\r?\n/);
  const fences = fenceLines(lines);
  const opts: Options = {
    padding: options?.padding ?? 1,
    alignment: options?.alignment,
  };

  const result: string[] = [];
  let tablesFormatted = 0;
  let i = 0;

  while (i < lines.length) {
    const table = parseTable(lines, i, fences);

    if (table) {
      const formatted = formatTable(table, opts);
      for (const line of formatted) result.push(line);
      tablesFormatted++;
      i = table.endIndex + 1;
    } else {
      result.push(lines[i] ?? "");
      i++;
    }
  }

  return {
    output:
      prefix +
      result.map((line, index) => line + (endings[index] ?? "")).join(""),
    tablesFormatted,
  };
}

/**
 * Markdown Table Formatter tool.
 * Formats and aligns existing markdown tables.
 */
export const markdownTableFormatter = defineTool({
  meta: {
    id: "markdown/table-formatter",
    name: "Markdown Table Formatter",
    description:
      "Free online Markdown table formatter — align columns, normalize padding, and set left/center/right alignment on existing Markdown tables instantly in your browser. No data is stored. Automatically calculates column widths and formats separator rows.",
    category: "markdown",
    subgroup: "Core",
    tier: ToolTier.CLIENT,
    keywords: ["markdown", "table", "format", "align", "prettify", "md"],
    examples: [
      {
        title: "Format a messy Markdown table",
        description: "Align columns in an unformatted Markdown table",
        input: "| Name | Age |\n|---|---|\n| Alice | 30 |\n| Bob | 25 |",
        output:
          "| Name  | Age |\n| :---- | :-- |\n| Alice | 30  |\n| Bob   | 25  |",
      },
    ],
  },
  inputSchema,
  outputSchema,
  optionsSchema,
  execute,
});
