"use client";

import { Braces, CalendarClock, ImageOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { HomeSearch } from "./home-search";

const featuredTasks = [
  { label: "jsonField", href: "/tools/json/path-query", icon: Braces },
  { label: "photoMetadata", href: "/tools/image/exif-remover", icon: ImageOff },
  {
    label: "cronRun",
    href: "/tools/datetime/cron-next-runs",
    icon: CalendarClock,
  },
] as const;

export function CommonTasks(): React.ReactElement {
  const t = useTranslations("home.hero");
  return (
    <nav
      aria-label={t("taskNav")}
      className="mt-3 flex flex-col flex-wrap gap-x-6 sm:flex-row"
    >
      {featuredTasks.map(({ label, href, icon: Icon }) => (
        <Link
          key={label}
          href={href}
          prefetch={false}
          className="text-muted-foreground hover:text-primary flex min-h-11 items-center gap-2 text-[13px] font-medium hover:underline"
        >
          <Icon aria-hidden="true" className="text-primary size-4" />
          {t(`tasks.${label}`)}
        </Link>
      ))}
    </nav>
  );
}

export function HeroSection(
  props: React.ComponentProps<typeof HomeSearch>
): React.ReactElement {
  const t = useTranslations("home.hero");
  return (
    <section className="home-hero">
      <div className="home-wrap relative">
        <div className="home-intro">
          <h1 className="leading-[1.12] font-[690] tracking-[-0.057em]">
            {t("headline")}
            <span className="text-primary" aria-hidden="true">
              .
            </span>
          </h1>
          <p className="text-muted-foreground mt-2 tracking-[-0.018em] text-balance md:mt-3">
            {t("subheadline")}
          </p>
          <HomeSearch {...props} />
        </div>
      </div>
    </section>
  );
}
