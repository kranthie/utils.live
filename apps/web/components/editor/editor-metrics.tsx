import { memo } from "react";
import { useTranslations } from "next-intl";
import { formatBytes } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-media-query";

interface EditorMetricsProps {
  value: string;
  bytes: number | undefined;
}

// Only measure completed runs. Use the existing UTF-8 byte count and count line
// breaks without allocating an array of every line for a large document.
export const EditorMetrics = memo(function EditorMetrics({
  value,
  bytes,
}: EditorMetricsProps): React.ReactElement | null {
  const t = useTranslations("editor.output");
  const mobile = useIsMobile();
  if (mobile || bytes === undefined) return null;
  let lines = 1;
  const breaks = /\r\n?|\n/g;
  while (breaks.test(value)) lines++;
  return (
    <div className="editor-metrics text-muted-foreground shrink-0 border-t px-4 py-2 text-xs tabular-nums">
      {t("lines", { count: lines })} · {formatBytes(bytes)}
    </div>
  );
});
