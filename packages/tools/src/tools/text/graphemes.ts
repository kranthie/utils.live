let segmenter: Intl.Segmenter | undefined;

/** Keep combined characters, emoji sequences and CRLF intact. */
export function graphemes(text: string): string[] {
  // Most pasted code is ASCII. Avoid allocating a SegmentData per character.
  if (/^\p{ASCII}*$/u.test(text) && !text.includes("\r\n")) {
    return text.split("");
  }
  if (typeof Intl.Segmenter !== "function") {
    throw new Error(
      "Use a browser with Intl.Segmenter support to keep combined characters intact."
    );
  }
  segmenter ??= new Intl.Segmenter(undefined, { granularity: "grapheme" });
  return Array.from(segmenter.segment(text), (part) => part.segment);
}

/** Word filters should agree with the text truncator on visible length. */
export function graphemeCount(text: string): number {
  return /^\p{ASCII}*$/u.test(text) && !text.includes("\r\n")
    ? text.length
    : graphemes(text).length;
}
