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
    <section className={cn("bg-muted/30 border-t py-12 sm:py-16", className)}>
      <div className="mx-auto w-[calc(100%-2rem)] max-w-[1196px] md:w-[90%]">
        <p className="mb-3 text-center text-xs font-semibold tracking-widest text-indigo-700 uppercase dark:text-indigo-300">
          {t("eyebrow")}
        </p>
        <h2 className="mb-8 text-center text-2xl font-bold sm:text-3xl">
          {t("heading")}
        </h2>
        <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((feature) => (
            <div key={feature.title} className="text-center">
              <div className="bg-primary/10 mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl">
                <feature.icon className="text-primary h-8 w-8" />
              </div>
              <h3 className="mb-2 text-lg font-semibold">{feature.title}</h3>
              <p className="text-muted-foreground">{feature.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
