"use client";
import { useFormatter, useTranslations } from "next-intl";

// Use what the editor actually received and what Copy exports. A JS string
// length would undercount UTF-8 for emoji and non-Latin identifiers.
const compactors = new Set([
  "code/batch-minify",
  "code/js-minify",
  "code/ts-minify",
  "code/xml-minify-code",
  "code/json-minify-code",
  "code/graphql-minify",
  "code/comment-stripper",
  "css/minify",
  "html/minify",
  "json/minify",
  "sql/minify",
  "xml/minify",
  "svg/svg-optimizer",
]);

export function ByteChange({
  id,
  bytes,
}: {
  id: string;
  bytes?: { inputSize: number; outputSize: number };
}): React.ReactElement | null {
  const t = useTranslations("editor");
  const format = useFormatter();
  if (!compactors.has(id) || !bytes?.inputSize) return null;
  const { inputSize, outputSize } = bytes;
  const change = (outputSize - inputSize) / inputSize;
  return (
    <div
      className="text-muted-foreground flex shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b px-3 py-2 font-mono text-xs tabular-nums"
      dir="ltr"
    >
      <span>UTF-8</span>
      <span>
        <span className="sr-only">{t("input.title")} </span>
        {format.number(inputSize)} B
      </span>
      <span aria-hidden="true">→</span>
      <span>
        <span className="sr-only">{t("output.title")} </span>
        {format.number(outputSize)} B
      </span>
      <span className="text-foreground font-semibold">
        {format.number(change, {
          style: "percent",
          maximumFractionDigits: 1,
          signDisplay: "exceptZero",
        })}
      </span>
    </div>
  );
}
