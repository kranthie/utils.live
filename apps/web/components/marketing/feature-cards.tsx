import { Zap, Shield, Globe, Sparkles } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";

interface FeatureCardsProps {
  toolCountLabel: string;
  className?: string;
}

export async function FeatureCards({
  toolCountLabel,
  className,
}: FeatureCardsProps): Promise<React.ReactElement> {
  const t = await getTranslations("home.features");

  const FEATURES = [
    {
      icon: Zap,
      title: t("instantResults.title"),
      description: t("instantResults.description"),
    },
    {
      icon: Shield,
      title: t("privacyFirst.title"),
      description: t("privacyFirst.description"),
    },
    {
      icon: Globe,
      title: t("freeOpenSource.title"),
      description: t("freeOpenSource.description"),
    },
    {
      icon: Sparkles,
      title: t("toolsCount.title", { toolCountLabel }),
      description: t("toolsCount.description"),
    },
  ];

  return (
    <section className={cn("bg-card border-y py-8 sm:py-12", className)}>
      <div className="site-width">
        <h2 className="section-title mb-6">{t("heading")}</h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {FEATURES.map((feature) => (
            <div key={feature.title}>
              <h3 className="flex items-center gap-2.5 text-base font-semibold">
                <feature.icon
                  aria-hidden="true"
                  className="text-primary size-5 shrink-0"
                />
                {feature.title}
              </h3>
              <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
