"use client";

import { ArrowRight, ArrowUpRight, History } from "lucide-react";
import { useTranslations } from "next-intl";
import { useKeyboard } from "@/components/providers/keyboard-provider";
import { LucideIcon } from "@/components/shared/lucide-icon";
import { useRecentTools } from "@/hooks/use-recent-tools";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/utils";

const colors = {
  json: "bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
  regex: "bg-fuchsia-500/10 text-fuchsia-700 dark:text-fuchsia-300",
  text: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  jwt: "bg-orange-500/10 text-orange-700 dark:text-orange-300",
  identifiers: "bg-sky-500/10 text-sky-700 dark:text-sky-300",
  math: "bg-teal-500/10 text-teal-700 dark:text-teal-300",
  datetime: "bg-rose-500/10 text-rose-700 dark:text-rose-300",
  encoding: "bg-violet-500/10 text-violet-700 dark:text-violet-300",
};

interface Shortcut {
  href: string;
  name: string;
  category: keyof typeof colors;
  icon: string;
}

export function QuickAccess({
  tools,
  count,
}: {
  tools: Shortcut[];
  count: number;
}): React.ReactElement {
  const t = useTranslations("home.hero");
  const { recentIds } = useRecentTools();
  const { setSearchOpen } = useKeyboard();
  return (
    <section
      aria-labelledby="quick-access"
      className="mx-auto w-full max-w-6xl px-4 pb-10 sm:px-6 sm:pb-14"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-x-3">
        <h2
          id="quick-access"
          className="text-xl font-semibold tracking-tight sm:text-2xl"
        >
          {t("quickAccess")}
        </h2>
        <div className="flex flex-wrap items-center gap-x-3 text-sm font-medium sm:gap-x-5">
          {recentIds.length > 0 && (
            <button
              type="button"
              aria-haspopup="dialog"
              onClick={() => setSearchOpen(true)}
              className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center gap-1.5 hover:underline"
            >
              <History className="size-4" aria-hidden="true" />
              {t("recentTools")}
            </button>
          )}
          <Link
            href="/tools"
            prefetch={false}
            className="inline-flex min-h-11 items-center gap-1.5 text-indigo-700 hover:underline dark:text-indigo-300"
          >
            {t("browseAll", { count })}
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
        {tools.map(({ name, href, icon, category }) => (
          <Link
            href={href}
            prefetch={false}
            key={href}
            className="group bg-card hover:border-brand/60 focus-visible:ring-brand relative flex min-w-0 flex-col items-start gap-2.5 rounded-xl border p-3 shadow-xs transition-[border-color,box-shadow] hover:shadow-md focus-visible:ring-2 sm:min-h-20 sm:flex-row sm:items-center sm:gap-3 sm:p-4"
          >
            <span
              className={cn(
                "grid size-9 shrink-0 place-items-center rounded-lg sm:size-10",
                colors[category]
              )}
            >
              <LucideIcon name={icon} className="size-5" aria-hidden="true" />
            </span>
            <span className="flex-1 text-sm leading-snug font-semibold tracking-tight wrap-anywhere sm:text-base">
              {name}
            </span>
            <ArrowUpRight
              aria-hidden="true"
              className="text-muted-foreground/60 group-hover:text-brand absolute top-4 right-3 size-4 shrink-0 sm:static"
            />
          </Link>
        ))}
      </div>
    </section>
  );
}
