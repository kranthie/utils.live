"use client";

import { History } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { useKeyboard } from "@/components/providers/keyboard-provider";
import { LucideIcon } from "@/components/shared/lucide-icon";
import { PinTool } from "@/components/tools/pin-tool";
import { cn } from "@/lib/utils";

export interface Shortcut {
  id: string;
  name: string;
  category: string;
}
export interface HomeCategory {
  id: string;
  name: string;
  icon: string;
}

const palettes: Record<string, string> = {
  json: "bg-[#edf1ff] text-[#304be3] dark:bg-indigo-400/15 dark:text-indigo-300",
  math: "bg-[#f2edff] text-[#7541d3] dark:bg-purple-400/15 dark:text-purple-300",
  regex:
    "bg-[#f2edff] text-[#7541d3] dark:bg-purple-400/15 dark:text-purple-300",
  datetime:
    "bg-[#e2f7f3] text-[#067663] dark:bg-teal-400/15 dark:text-teal-300",
  encoding:
    "bg-[#e2f7f3] text-[#067663] dark:bg-teal-400/15 dark:text-teal-300",
  identifiers:
    "bg-[#fff2e7] text-[#bc500f] dark:bg-orange-400/15 dark:text-orange-300",
  text: "bg-[#fff2e7] text-[#bc500f] dark:bg-orange-400/15 dark:text-orange-300",
  jwt: "bg-rose-50 text-rose-700 dark:bg-rose-400/15 dark:text-rose-300",
  color:
    "bg-fuchsia-50 text-fuchsia-700 dark:bg-fuchsia-400/15 dark:text-fuchsia-300",
};
const icons: Record<string, string> = {
  "math/prime-factorization": "GitFork",
  "text/diff": "GitCompare",
  "json/validator": "CheckCircle",
  "crypto/sha256-hash": "Hash",
  "datetime/cron-next-runs": "CalendarClock",
  "encoding/url-encode": "Code2",
  "image/exif-remover": "ImageOff",
  "json/path-query": "ListTree",
};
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
  const t = useTranslations("home.hero");
  const label = summaries[tool.id];
  return (
    <div
      className={cn(
        "relative min-w-0",
        quick
          ? "home-pin bg-card hover:border-primary/50 rounded-2xl border transition-shadow hover:shadow-md"
          : "border-border/70 border-b"
      )}
    >
      <Link
        href={`/tools/${tool.id}`}
        prefetch={false}
        aria-label={tool.name}
        data-home-tool={quick ? undefined : ""}
        className={cn(
          "group hover:text-primary flex h-full min-w-0 rounded-xl",
          quick
            ? "flex-col items-start gap-2.5 p-3 min-[960px]:gap-3.5 min-[960px]:p-5"
            : "min-h-[78px] items-center gap-3 py-3 pr-11 md:min-h-[88px]"
        )}
      >
        <span
          className={cn(
            "grid shrink-0 place-items-center",
            quick
              ? "size-9 rounded-[10px] min-[960px]:size-11 min-[960px]:rounded-xl"
              : "size-10 rounded-[10px]",
            palettes[tool.category] ?? "bg-accent text-accent-foreground"
          )}
        >
          <LucideIcon
            name={icons[tool.id] ?? category?.icon ?? "Box"}
            className={cn("size-5", quick && "min-[960px]:size-6")}
            aria-hidden="true"
          />
        </span>
        <span className="max-w-full min-w-0">
          <span
            className={cn(
              "block leading-snug font-[620] tracking-[-0.025em] wrap-anywhere",
              quick
                ? "text-sm min-[960px]:text-base xl:text-[17px]"
                : "text-[15px]"
            )}
          >
            {tool.name}
          </span>
          <span
            className={cn(
              "text-muted-foreground mt-1 text-[13px] leading-snug",
              quick ? "hidden min-[960px]:block" : "block"
            )}
          >
            {label ? t(`summaries.${label}`) : category?.name}
          </span>
        </span>
      </Link>
      <PinTool
        id={tool.id}
        name={tool.name}
        className={
          quick
            ? "absolute top-1 right-1 md:top-2 md:right-2"
            : "aria-pressed:text-primary absolute top-1/2 -right-1 -translate-y-1/2"
        }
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
      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2 md:mb-3">
        <h2 id="quick-access" className="home-heading">
          {t("quickAccess")}
        </h2>
        {hasHistory && (
          <button
            type="button"
            aria-haspopup="dialog"
            className="text-muted-foreground hover:text-primary inline-flex min-h-11 cursor-pointer items-center gap-2 text-[13px] font-medium hover:underline"
            onClick={() => setSearchOpen(true)}
          >
            <History className="size-4" aria-hidden="true" />
            {t("recentTools")}
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4 md:gap-4">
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
        <div className="mt-3 flex flex-wrap items-center gap-x-4 text-[13px]">
          <History
            className="text-muted-foreground size-4"
            aria-label={t("recentTools")}
          />
          {recent.map((tool) => (
            <Link
              key={tool.id}
              href={`/tools/${tool.id}`}
              prefetch={false}
              className="text-primary inline-flex min-h-11 items-center font-medium hover:underline"
            >
              {tool.name}
            </Link>
          ))}
        </div>
      )}
    </section>
  );
}
