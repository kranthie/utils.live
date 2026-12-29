import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { textPage } from "@/lib/tools/text-page";
import { Button } from "@/components/ui/button";

// Display-only. Copy and Download still use the original complete value.
export function PlainResult({ value }: { value: string }): React.ReactElement {
  return usePlainResult(value);
}

export function usePlainResult(value: string): React.ReactElement {
  const [requested, setRequested] = useState(0);
  return (
    <ResultPart
      value={value}
      requested={requested}
      setRequested={setRequested}
    />
  );
}

function ResultPart({
  value,
  requested,
  setRequested,
}: {
  value: string;
  requested: number;
  setRequested: (index: number) => void;
}): React.ReactElement {
  const t = useTranslations("editor.output");
  const { part, count, text } = textPage(value, requested);
  const label = count === 1 ? t("title") : t("part", { page: part + 1, count });
  return (
    <div className="bg-canvas flex h-full min-h-24 min-w-0 flex-col">
      <textarea
        readOnly
        key={part}
        className="bg-canvas text-foreground focus-visible:ring-ring min-h-0 w-full flex-1 resize-none p-3 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset"
        value={text}
        aria-label={label}
        spellCheck={false}
      />
      {count > 1 && (
        <div className="text-muted-foreground flex min-w-0 flex-wrap items-center justify-between gap-1 border-t px-1 text-xs tabular-nums">
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="size-11 shrink-0"
            aria-label={t("prevPart")}
            disabled={part === 0}
            onClick={() => setRequested(part - 1)}
          >
            <ChevronLeft aria-hidden />
          </Button>
          <span
            className="min-w-0 flex-1 text-center wrap-anywhere"
            role="status"
          >
            {label}
          </span>
          <Button
            type="button"
            size="icon"
            variant="ghost"
            className="size-11 shrink-0"
            aria-label={t("nextPart")}
            disabled={part + 1 >= count}
            onClick={() => setRequested(part + 1)}
          >
            <ChevronRight aria-hidden />
          </Button>
        </div>
      )}
    </div>
  );
}
