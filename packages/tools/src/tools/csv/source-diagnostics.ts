import Papa from "papaparse";
import { z } from "zod";
import { sourcePosition } from "../../core/errors";

export const csvDiagnosticSchema = z.object({
  message: z.string(),
  line: z.number(),
  column: z.number(),
});

interface CsvIssue {
  message: string;
  row?: number | undefined;
  /** PapaParse points just after the opening quote for its quote diagnostics. */
  index?: number | undefined;
  expectedColumns?: number | undefined;
}

/** Find the first extra column in a row that PapaParse has already validated.
 * Quoted delimiters and escaped quotes belong to the field.
 */
function extraColumnOffset(
  text: string,
  start: number,
  end: number,
  delimiter: string,
  expected: number
): number {
  let fieldStart = start;
  let quoted = false;
  let columns = 1;
  for (let i = start; i < end; i++) {
    if (text[i] === '"') {
      if (quoted && text[i + 1] === '"') i++;
      else if (quoted || i === fieldStart) quoted = !quoted;
    } else if (!quoted && text[i] === delimiter) {
      fieldStart = i + 1;
      if (columns++ === expected) return fieldStart;
    }
  }
  return end;
}

export function locateCsvIssues(
  source: string,
  parsedText: string,
  sourceStart: number,
  meta: Papa.ParseMeta,
  issues: CsvIssue[],
  skipEmpty: boolean
): z.infer<typeof csvDiagnosticSchema>[] {
  // Limit editor actions and avoid retaining a second copy of all parsed rows.
  const targets = issues
    .filter(
      (issue) =>
        issue.index !== undefined || issue.expectedColumns !== undefined
    )
    .slice(0, 5);
  if (!targets.length) return [];
  const base = sourceStart + (parsedText.startsWith("\uFEFF") ? 1 : 0);
  const offsets = new Map<CsvIssue, number>();
  for (const issue of targets) {
    if (issue.index !== undefined)
      offsets.set(issue, base + Math.max(0, issue.index - 1));
  }
  const widths = new Map(
    targets
      .filter((issue) => issue.expectedColumns !== undefined)
      .map((issue) => [issue.row, issue])
  );
  if (widths.size) {
    let start = base;
    let rowIndex = 0;
    Papa.parse<string[]>(parsedText, {
      delimiter: meta.delimiter,
      newline: meta.linebreak as "\r" | "\n" | "\r\n",
      step({ data, meta: row }, parser) {
        const next = base + row.cursor;
        if (!(skipEmpty && data.length === 1 && data[0] === "")) {
          const issue = widths.get(rowIndex);
          if (issue && issue.expectedColumns !== undefined) {
            const end = source.slice(start, next).endsWith(meta.linebreak)
              ? next - meta.linebreak.length
              : next;
            offsets.set(
              issue,
              extraColumnOffset(
                source,
                start,
                end,
                meta.delimiter,
                issue.expectedColumns
              )
            );
            widths.delete(rowIndex);
          }
          rowIndex++;
        }
        start = next;
        if (!widths.size) parser.abort();
      },
    });
  }
  return targets.flatMap((issue) => {
    const offset = offsets.get(issue);
    return offset === undefined
      ? []
      : [{ message: issue.message, ...sourcePosition(source, offset) }];
  });
}
