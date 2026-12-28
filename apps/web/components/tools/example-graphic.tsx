"use client";

import Image from "next/image";
import { useTranslations } from "next-intl";
import { useHydrated } from "@/hooks/use-hydrated";
import { SnippetText } from "@/components/shared/code-snippet";

// Published examples only. Treat SVG as a separate image, never as markup in
// the page. Keep text in the static export without repeating the SVG payload.
export function ExampleGraphic({
  svg,
  title,
}: {
  svg: string;
  title: string;
}): React.ReactElement {
  const shell = useTranslations("tools.shell");
  const ready = useHydrated();
  return (
    <>
      {ready && (
        <div className="bg-muted/30 relative mx-3 my-2 min-h-44 flex-1 rounded-lg">
          <Image
            alt={title + " · " + shell("previewLabel")}
            fill
            unoptimized
            src={"data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg)}
            className="object-contain p-2"
          />
        </div>
      )}
      <details className="border-t">
        <summary className="text-muted-foreground hover:text-primary min-h-11 cursor-pointer px-3 py-3 text-sm font-medium">
          {shell("sourceLabel")}
        </summary>
        <pre
          tabIndex={0}
          aria-label={shell("sourceLabel")}
          className="max-h-64"
        >
          <SnippetText value={svg} language="xml" />
        </pre>
      </details>
    </>
  );
}
