"use client";

import { useEffect, useRef } from "react";
import { useLocale, useTranslations } from "next-intl";
import { RefreshCw, ArrowRight } from "lucide-react";
import { isAssetLoadError } from "@/lib/release-recovery";
import { AssetNotice } from "@/components/editor/asset-recovery";
import { Button } from "@/components/ui/button";

export interface PageErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export function PageError({
  error,
  reset,
}: PageErrorProps): React.ReactElement {
  const t = useTranslations("errors.generic");
  const missing = useTranslations("errors.notFound");
  const base = "/" + useLocale();
  const title = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    title.current?.focus();
  }, [error]);

  return (
    <section className="mx-auto max-w-xl py-10 text-start sm:py-16">
      <h1
        className="text-3xl font-[660] tracking-tight focus:outline-none sm:text-4xl"
        tabIndex={-1}
        ref={title}
      >
        {t("heading")}
      </h1>
      <div className="my-5">
        {isAssetLoadError(error) ? (
          <AssetNotice part="page" />
        ) : (
          <p className="text-muted-foreground leading-relaxed">
            {t("description")}
          </p>
        )}
      </div>
      {process.env.NODE_ENV === "development" && error.message && (
        <pre className="bg-muted text-destructive my-4 overflow-auto rounded-lg p-4 text-sm">
          <code>{error.message}</code>
        </pre>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button onClick={reset} type="button" className="min-h-11">
          <RefreshCw aria-hidden className="size-4" />
          {t("tryAgain")}
        </Button>
        <Button variant="outline" className="min-h-11" asChild>
          <a href={base + "/tools"}>
            {missing("browseTools")}{" "}
            <ArrowRight aria-hidden className="size-4" />
          </a>
        </Button>
        <Button variant="ghost" className="min-h-11" asChild>
          <a href={base}>{t("goHome")}</a>
        </Button>
      </div>
      <a
        href={base + "/contact"}
        className="text-primary mt-3 inline-flex min-h-11 items-center text-sm font-medium hover:underline"
      >
        {t("contactSupport")}
      </a>
    </section>
  );
}
