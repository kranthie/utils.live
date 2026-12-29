"use client";

import { useEffect, useRef } from "react";
import { Link2, Check } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { useClipboard } from "@/hooks/use-clipboard";
import { pageUrl } from "@/lib/page-url";

interface ExampleLinkProps {
  toolId: string;
  title: string;
  anchor: string;
  ready: boolean;
}

/** Share only the public example. Never include the visitor's URL, editor or options. */
export function ExampleLink({
  toolId,
  title,
  anchor,
  ready,
}: ExampleLinkProps): React.ReactElement {
  const t = useTranslations("tools.documentation");
  const actions = useTranslations("common.actions");
  const { copy, copied, error } = useClipboard();
  const link =
    pageUrl(useLocale(), "/tools/" + toolId) + "#" + encodeURIComponent(anchor);
  const manual = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (error) {
      manual.current?.focus();
      manual.current?.select();
    }
  }, [error]);

  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        disabled={!ready}
        className="min-h-11 px-2.5 md:min-h-9"
        aria-label={t("linkLabel", { title })}
        onClick={() => void copy(link)}
      >
        {copied ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />}
        {t("copyLink")}
      </Button>
      <span className="sr-only" role="status">
        {copied ? actions("copied") : ""}
      </span>
      {error && (
        <label className="text-muted-foreground grid w-full min-w-0 gap-1 text-sm">
          {t("manualLink")}
          <input
            className="bg-background text-foreground border-input focus-visible:ring-ring h-11 min-w-0 rounded-md border px-2 font-mono text-base focus-visible:ring-2"
            value={link}
            readOnly
            ref={manual}
            onClick={(e) => e.currentTarget.select()}
          />
        </label>
      )}
    </>
  );
}
