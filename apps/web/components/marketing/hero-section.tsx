"use client";

import { Braces, CalendarClock, ImageOff, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { KeyboardShortcut } from "@/components/shared/keyboard-shortcut";
import { useKeyboard } from "@/components/providers/keyboard-provider";

const featuredTasks = [
  { label: "jsonField", href: "/tools/json/path-query", icon: Braces },
  { label: "photoMetadata", href: "/tools/image/exif-remover", icon: ImageOff },
  {
    label: "cronRun",
    href: "/tools/datetime/cron-next-runs",
    icon: CalendarClock,
  },
] as const;

export function HeroSection({
  toolCountLabel,
}: {
  toolCountLabel: string;
}): React.ReactElement {
  const t = useTranslations("home.hero");
  const { setSearchOpen } = useKeyboard();

  return (
    <section className="relative isolate px-4 pt-9 pb-6 text-center sm:pt-16 sm:pb-9 lg:pt-20">
      <div
        aria-hidden="true"
        className="home-dot-grid pointer-events-none absolute inset-0 -z-10"
      />
      <h1 className="text-[1.875rem] leading-[1.08] font-bold tracking-[-0.045em] min-[360px]:text-[2.125rem] sm:text-5xl lg:text-[3.5rem]">
        {t("headline")}
        <span aria-hidden="true" className="text-brand">
          .
        </span>
      </h1>
      <p className="text-muted-foreground mx-auto mt-3 max-w-xl text-base text-balance sm:mt-4 sm:text-lg">
        {t("subheadline")}
      </p>
      <button
        type="button"
        onClick={() => setSearchOpen(true)}
        aria-label={t("searchAriaLabel")}
        aria-haspopup="dialog"
        className="group bg-card border-brand/35 hover:border-brand focus-visible:ring-brand/40 mx-auto mt-6 flex h-14 w-full max-w-2xl cursor-pointer items-center gap-3 rounded-2xl border px-4 text-left shadow-[0_4px_20px_-6px_rgba(79,70,229,0.18)] transition-colors focus-visible:ring-4 max-[359px]:gap-2 max-[359px]:px-3 sm:mt-8 sm:h-16 sm:px-5"
      >
        <Search
          className="size-5 shrink-0 text-indigo-600 sm:size-6 dark:text-indigo-300"
          aria-hidden="true"
        />
        <span className="text-muted-foreground flex-1 text-sm max-[359px]:text-[13px] sm:text-base">
          {t("searchPlaceholder", { toolCountLabel })}
        </span>
        <KeyboardShortcut
          keys={["meta", "k"]}
          size="sm"
          className="hidden sm:flex"
        />
      </button>
      <nav
        aria-label={t("taskNav")}
        className="mx-auto mt-3 grid max-w-2xl justify-center gap-x-2 sm:flex sm:flex-wrap lg:gap-x-4"
      >
        {featuredTasks.map(({ label, href, icon: Icon }) => (
          <Link
            key={href}
            href={href}
            prefetch={false}
            className="text-muted-foreground hover:text-foreground hover:bg-card/90 focus-visible:ring-ring inline-flex min-h-11 items-center gap-2 rounded-lg px-2 text-sm font-medium transition-colors focus-visible:ring-2"
          >
            <Icon
              className="size-4 shrink-0 text-indigo-600 dark:text-indigo-300"
              aria-hidden="true"
            />
            {t(`tasks.${label}`)}
          </Link>
        ))}
      </nav>
    </section>
  );
}
