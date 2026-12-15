import { ArrowRight, BookOpen } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";

export async function CTASection(): Promise<React.ReactElement> {
  const t = await getTranslations("common");
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 px-4 py-9">
      <Link
        href="/tools"
        prefetch={false}
        className="bg-primary text-primary-foreground hover:bg-primary/90 inline-flex min-h-11 items-center gap-2 rounded-lg px-5 py-2 text-sm font-medium"
      >
        {t("actions.browseTools")}
        <ArrowRight className="size-4" aria-hidden="true" />
      </Link>
      <Link
        href="/blog"
        prefetch={false}
        className="text-muted-foreground hover:text-foreground inline-flex min-h-11 items-center gap-2 text-sm font-medium"
      >
        <BookOpen className="size-4" aria-hidden="true" />
        {t("nav.guides")}
      </Link>
    </div>
  );
}
