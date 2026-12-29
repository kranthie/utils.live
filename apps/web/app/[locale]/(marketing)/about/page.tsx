import { Link } from "@/i18n/navigation";
import { pageMetadata } from "@/lib/seo/page-metadata";
import type { Metadata } from "next";
import { Zap, Shield, Code, Globe, Users, Heart } from "lucide-react";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { getToolCount, getCategorySummaries } from "@/lib/tools/get-tool";

interface AboutPageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({
  params,
}: AboutPageProps): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata({
    locale,
    path: "/about",
    image: "/og/about.png",
    title: "About",
    description:
      "Learn about utils.live and our mission to make developer tools accessible, fast, and privacy-focused.",
  });
}

export default async function AboutPage({
  params,
}: AboutPageProps): Promise<React.ReactElement> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("marketing.about");

  const categories = await getTranslations("tools.search");

  const VALUES = [
    {
      icon: Zap,
      title: t("values.speedFirst.title"),
      description: t("values.speedFirst.description"),
    },
    {
      icon: Shield,
      title: t("values.privacyByDesign.title"),
      description: t("values.privacyByDesign.description"),
    },
    {
      icon: Code,
      title: t("values.developerExperience.title"),
      description: t("values.developerExperience.description"),
    },
    {
      icon: Globe,
      title: t("values.freeAccessible.title"),
      description: t("values.freeAccessible.description"),
    },
  ];

  const STATS = [
    { value: getToolCount(), label: t("stats.developerTools") },
    { value: "100%", label: t("stats.freeCoreTools") },
    { value: "0", label: t("stats.dataCollected") },
    { value: getCategorySummaries().length, label: categories("categories") },
  ];

  return (
    <div className="site-width max-w-5xl py-10 sm:py-16">
      {/* Hero Section */}
      <div className="mb-8 max-w-3xl sm:mb-12">
        <h1 className="mb-4 max-w-2xl text-4xl leading-[1.1] font-[660] tracking-[-0.05em] sm:text-5xl lg:text-6xl">
          {t("hero.headingPrefix")}{" "}
          <span className="text-primary">{t("hero.gradientText")}</span>
        </h1>
        <p className="text-muted-foreground text-base leading-relaxed sm:text-lg">
          {t("hero.description")}
        </p>
      </div>

      {/* Stats */}
      <div className="surface mb-10 grid grid-cols-2 gap-y-6 px-2 py-6 sm:mb-14 md:grid-cols-4 md:divide-x">
        {STATS.map((stat) => (
          <div key={stat.label} className="text-center">
            <div className="text-primary font-mono text-3xl font-semibold tracking-tight sm:text-4xl">
              {stat.value}
            </div>
            <div className="text-muted-foreground mt-1 text-sm">
              {stat.label}
            </div>
          </div>
        ))}
      </div>

      {/* Values */}
      <div className="mb-10 sm:mb-14">
        <h2 className="section-title mb-6">{t("values.heading")}</h2>
        <div className="grid gap-8 md:grid-cols-2">
          {VALUES.map((value) => {
            const Icon = value.icon;
            return (
              <div key={value.title} className="flex gap-4">
                <div className="bg-accent flex h-10 w-10 shrink-0 items-center justify-center rounded-lg">
                  <Icon className="text-primary size-5" />
                </div>
                <div>
                  <h3 className="mb-2 font-semibold">{value.title}</h3>
                  <p className="text-muted-foreground text-sm leading-relaxed">
                    {value.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Mission */}
      <div className="bg-accent rounded-xl p-6 sm:p-9">
        <Heart className="text-primary mb-4 size-6" />
        <h2 className="mb-4 text-2xl font-bold">{t("mission.heading")}</h2>
        <p className="text-muted-foreground leading-relaxed">
          {t("mission.description")}
        </p>
      </div>

      {/* Team */}
      <div className="mt-10 sm:mt-14">
        <h2 className="mb-4 text-2xl font-bold sm:text-3xl">
          {t("team.headingPrefix")}{" "}
          <span className="text-primary">{t("team.gradientText")}</span>
        </h2>
        <p className="text-muted-foreground max-w-3xl">
          {t("team.description")}
        </p>
        <Link
          href="/contact"
          prefetch={false}
          className="text-primary mt-3 inline-flex min-h-11 items-center gap-2 font-medium hover:underline"
        >
          <Users aria-hidden="true" className="size-4" />
          <span className="text-sm">{t("team.feedbackWelcome")}</span>
        </Link>
      </div>
    </div>
  );
}
