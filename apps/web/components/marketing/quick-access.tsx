"use client";

import { History } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { ResultLink } from "@/components/tools/result-link";
import type { UnitQuery } from "@/lib/tools/unit-navigation";
import { useKeyboard } from "@/components/providers/keyboard-provider";
import { ToolIcon } from "@/components/shared/tool-icon";
import { toolSummary } from "@/lib/tools/tool-summary";
import { PinTool } from "@/components/tools/pin-tool";
import { cn } from "@/lib/utils";

export interface Shortcut {
  id: string;
  name: string;
  category: string;
  description?: string;
  conversion?: UnitQuery;
}
export interface HomeCategory {
  id: string;
  name: string;
  icon: string;
}

const summaries: Record<string, string> = {
  "json/formatter": "json",
  "math/prime-factorization": "math",
  "datetime/unix-timestamp": "time",
  "identifiers/uuid-v4-generator": "uuid",
  "regex/regex-tester": "regex",
  "encoding/base64-decode": "base64",
  "text/diff": "diff",
  "jwt/jwt-decoder": "jwt",
  "json/validator": "validator",
  "color/color-picker": "color",
  "crypto/sha256-hash": "hash",
  "datetime/cron-next-runs": "cron",
  "encoding/url-encode": "url",
  "encoding/charset-detector": "charset",
  "image/exif-remover": "exif",
  "math/prime-checker": "prime",
};
export function HomeTool({
  tool,
  category,
  quick = false,
}: {
  tool: Shortcut;
  category: HomeCategory | undefined;
  quick?: boolean;
}): React.ReactElement {
  const locale = useLocale();
  const t = useTranslations("home.hero");
  const label = summaries[tool.id];
  const summary = label
    ? t(`summaries.${label}`)
    : tool.description
      ? toolSummary(tool.id, tool.description, locale)
      : category?.name;
  return (
    <div
      className={cn(
        "relative min-w-0",
        quick ? "home-pin" : "home-entry surface tool-link"
      )}
    >
      <ResultLink
        conversion={tool.conversion}
        href={`/tools/${tool.id}`}
        prefetch={false}
        aria-label={
          tool.conversion ? tool.name + " " + tool.conversion.label : tool.name
        }
        data-home-tool={quick ? undefined : ""}
        className={cn(
          "group hover:text-primary flex h-full min-w-0 rounded-lg",
          quick
            ? "flex-col items-start gap-2 px-3 py-2.5 lg:flex-row lg:items-center lg:gap-3 lg:pr-10 lg:pl-2"
            : "min-h-[80px] items-center gap-3 py-3 pr-10 pl-3 sm:min-h-[86px] sm:gap-3.5 sm:pl-4"
        )}
      >
        <ToolIcon
          id={tool.id}
          className={
            quick
              ? "size-8 rounded-lg [&>svg]:size-[18px]"
              : "size-9 sm:size-10"
          }
        />
        <span className="max-w-full min-w-0">
          <span
            className={cn(
              "block leading-snug font-[610] tracking-[-0.02em] wrap-anywhere",
              quick ? "text-sm" : "text-[15px]"
            )}
          >
            {tool.name}
          </span>
          {!quick && (
            <span className="text-muted-foreground mt-1 block text-sm leading-snug wrap-anywhere">
              {tool.conversion ? (
                <span className="text-primary font-mono font-semibold">
                  {tool.conversion.label}
                </span>
              ) : (
                summary
              )}
            </span>
          )}
        </span>
      </ResultLink>
      <PinTool
        id={tool.id}
        name={tool.name}
        className={cn(
          "aria-pressed:text-primary absolute right-0",
          quick
            ? "top-0 lg:top-1/2 lg:-translate-y-1/2"
            : "top-1/2 -translate-y-1/2"
        )}
      />
    </div>
  );
}

export function QuickAccess({
  tools,
  recent,
  hasHistory,
  categories,
}: {
  tools: Shortcut[];
  recent: Shortcut[];
  hasHistory: boolean;
  categories: Map<string, HomeCategory>;
}): React.ReactElement {
  const t = useTranslations("home.hero");
  const { setSearchOpen } = useKeyboard();
  return (
    <section aria-labelledby="quick-access">
      <div className="mb-3 flex min-h-10 flex-wrap items-center justify-between gap-x-1">
        <h2 id="quick-access" className="section-title">
          {t("quickAccess")}
        </h2>
        {hasHistory && (
          <button
            type="button"
            aria-haspopup="dialog"
            title={t("recentTools")}
            className="text-muted-foreground hover:text-primary inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-[13px] font-medium hover:underline"
            onClick={() => setSearchOpen(true)}
          >
            <History className="size-4" aria-hidden="true" />
            <span className="lg:sr-only">{t("recentTools")}</span>
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 lg:grid-cols-1 lg:gap-1">
        {tools.length ? (
          tools.map((tool) => (
            <HomeTool
              key={tool.id}
              tool={tool}
              category={categories.get(tool.category)}
              quick
            />
          ))
        ) : (
          <p className="text-muted-foreground col-span-full py-4 text-sm">
            {t("noPins")}
          </p>
        )}
      </div>
      {recent.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-x-4 border-t pt-3 text-[13px] lg:flex-col lg:items-start">
          <h3 className="section-label lg:mb-2">{t("recentTools")}</h3>
          {recent.map((tool) => (
            <Link
              key={tool.id}
              href={`/tools/${tool.id}`}
              prefetch={false}
              className="text-muted-foreground hover:text-primary inline-flex min-h-11 items-center font-medium hover:underline lg:min-h-9"
            >
              {tool.name}
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
