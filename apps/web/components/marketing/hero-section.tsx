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
      className="mt-3 flex flex-col flex-wrap gap-x-5 sm:flex-row lg:mt-6 lg:flex-col lg:items-start lg:border-t lg:pt-6"
    >
      <h2 className="section-label mb-2 hidden lg:block">{t("taskNav")}</h2>
      {featuredTasks.map(({ label, href, icon: Icon }) => (
        <Link
          key={label}
          href={href}
          prefetch={false}
          className="text-muted-foreground hover:text-primary flex min-h-11 items-center gap-2.5 text-[13px] font-medium hover:underline lg:min-h-10"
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
      <div className="site-width relative">
        <div className="home-intro">
          <h1 className="leading-[1.06] font-[660] tracking-[-0.053em] [word-spacing:0.04em]">
            {t("headline")}
            <span className="hero-cursor" aria-hidden="true" />
          </h1>
          <p className="text-muted-foreground mt-2 leading-relaxed tracking-[-0.015em] md:mt-3">
            {t("subheadline")}
          </p>
          <HomeSearch {...props} />
        </div>
      </div>
    </section>
  );
}
