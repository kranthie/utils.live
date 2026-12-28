"use client";

import { SnippetText } from "@/components/shared/code-snippet";
import { Play } from "lucide-react";
import { useTranslations } from "next-intl";
import { useHydrated } from "@/hooks/use-hydrated";
import { Button } from "@/components/ui/button";

export function ExamplePrompt({
  title,
  input,
  description,
  onTry,
  language,
}: {
  title: string;
  input: string;
  description?: string;
  language?: string;
  onTry: () => void;
}): React.ReactElement {
  const t = useTranslations("editor.start");
  const ready = useHydrated();
  // Plain sample text only. Never try to render an uploaded file, markup or
  // a large data URL in the empty state.
  const binary =
    /data:image\/[^,]{1,80};base64,/i.test(input) ||
    /^data:[^,]{1,120};base64,/i.test(input);
  const snippet =
    input.length <= 220
      ? input
      : input.slice(0, 218).replace(/[\uD800-\uDBFF]$/, "") + "…";
  return (
    <div className="example-prompt flex h-full min-w-0 flex-col overflow-auto p-4 md:p-6">
      <div className="m-auto w-full max-w-sm py-2">
        <p className="section-label text-primary mb-2">
          <span className="md:hidden">{t("exampleTitle")}</span>
          <span className="hidden md:inline">
            {binary ? t("exampleTitle") : t("sampleInput")}
          </span>
        </p>
        <p className="text-foreground text-base font-semibold tracking-tight wrap-anywhere">
          {title}
        </p>
        {description && (
          <p className="text-muted-foreground mt-1 text-[13px] leading-relaxed wrap-anywhere">
            {description}
          </p>
        )}
        {!binary && (
          <pre className="bg-muted/80 mt-3 max-h-28 overflow-auto rounded-lg border p-3 text-[13px] leading-relaxed wrap-anywhere whitespace-pre-wrap">
            <SnippetText value={snippet} language={language} />
          </pre>
        )}
        <Button
          size="sm"
          className="mt-4 gap-2"
          disabled={!ready}
          onClick={onTry}
        >
          <Play className="size-3.5" aria-hidden="true" />
          {t("tryExample")}
        </Button>
      </div>
    </div>
  );
}
