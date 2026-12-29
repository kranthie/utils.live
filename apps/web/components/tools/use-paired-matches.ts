import { useEffect, useState } from "react";
import type { editor, IRange } from "monaco-editor";

type Input = editor.IStandaloneCodeEditor;
type Side = "original" | "modified";

interface Match {
  side: Side;
  count: string;
  first: IRange;
}

const limit = 100;

// Keep the work local to a pair. Never put a selected string in React state,
// a search history or the other editor. Read it only after selection settles.
export function usePairedMatches(
  left: Input | null,
  right: Input | null,
  revision: number
): Match | null {
  const [match, setMatch] = useState<Match | null>(null);
  useEffect(() => {
    if (!left || !right) return;
    let pending: number | undefined;
    let marks: editor.IEditorDecorationsCollection | undefined;
    function clear(): void {
      window.clearTimeout(pending);
      if (!marks) return;
      marks.clear();
      marks = undefined;
      setMatch(null);
    }
    function listen(
      source: Input,
      target: Input,
      side: Side,
      immediate = false
    ): void {
      clear();
      const selections = source.getSelections();
      if (selections?.length !== 1) return;
      const range = selections[0]!;
      if (
        range.isEmpty() ||
        range.startLineNumber !== range.endLineNumber ||
        range.endColumn - range.startColumn > 128
      )
        return;
      const mark = (): void => {
        const model = target.getModel();
        if (!model || model.getValueLength() > 1_048_576) return;
        const text = source.getModel()?.getValueInRange(range);
        if (!text?.trim()) return;
        // Match a literal, respecting case and any spaces or punctuation.
        const hits = model.findMatches(
          text,
          false,
          false,
          true,
          null,
          false,
          limit + 1
        );
        if (!hits.length) return;
        marks = target.createDecorationsCollection(
          hits.slice(0, limit).map(({ range }) => ({
            range,
            options: { className: "paired-text-match" },
          }))
        );
        setMatch({
          side,
          first: hits[0]!.range,
          count: hits.length > limit ? limit + "+" : String(hits.length),
        });
      };
      if (immediate) mark();
      else pending = window.setTimeout(mark, 90);
    }
    const listeners = [
      // Returning to an unchanged selection can trigger focus alone.
      left.onDidFocusEditorText(() => listen(left, right, "modified", true)),
      right.onDidFocusEditorText(() => listen(right, left, "original", true)),
      left.onDidChangeCursorSelection(() => listen(left, right, "modified")),
      right.onDidChangeCursorSelection(() => listen(right, left, "original")),
      left.onDidChangeModelContent(clear),
      right.onDidChangeModelContent(clear),
      left.onDidChangeModel(clear),
      right.onDidChangeModel(clear),
    ];
    return () => {
      for (const listener of listeners) listener.dispose();
      clear();
    };
  }, [left, right, revision]);
  return match;
}
