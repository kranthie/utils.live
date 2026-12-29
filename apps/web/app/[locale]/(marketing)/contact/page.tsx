import { pageMetadata } from "@/lib/seo/page-metadata";
import type { Metadata } from "next";
import { Link } from "@/i18n/navigation";
import { Clock, MapPin } from "lucide-react";
import { setRequestLocale, getTranslations } from "next-intl/server";
import { ContactForm } from "@/components/forms/contact-form";

interface ContactPageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({
  params,
}: ContactPageProps): Promise<Metadata> {
  const { locale } = await params;
  return pageMetadata({
    locale,
    path: "/contact",
    image: "/og/contact.png",
    title: "Contact",
    description:
      "Get in touch with the utils.live team about features, bugs, or partnerships.",
  });
}

export default async function ContactPage({
  params,
}: ContactPageProps): Promise<React.ReactElement> {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("marketing.contact");

  const CONTACT_INFO = [
    {
      icon: Clock,
      title: t("info.responseTime.title"),
      value: t("info.responseTime.value"),
      description: t("info.responseTime.description"),
    },
    {
      icon: MapPin,
      title: t("info.location.title"),
      value: t("info.location.value"),
      description: t("info.location.description"),
    },
  ];

  return (
    <div className="site-width max-w-5xl py-8 sm:py-14">
      {/* Header */}
      <div className="mb-7 max-w-2xl sm:mb-10">
        <h1 className="page-title mb-3">{t("hero.heading")}</h1>
        <p className="text-muted-foreground text-base sm:text-lg">
          {t("hero.description")}
        </p>
      </div>

      <div className="mx-auto max-w-5xl">
        <div className="grid gap-8 lg:grid-cols-5 lg:gap-14">
          {/* Contact Info */}
          <div className="order-2 space-y-6 lg:order-1 lg:col-span-2">
            {CONTACT_INFO.map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="flex gap-4">
                  <div className="bg-accent flex h-10 w-10 shrink-0 items-center justify-center rounded-lg">
                    <Icon className="text-accent-foreground h-5 w-5" />
                  </div>
                  <div>
                    <h2 className="font-semibold">{item.title}</h2>
                    <p className="text-primary text-sm">{item.value}</p>
                    <p className="text-muted-foreground mt-1! text-sm">
                      {item.description}
                    </p>
                  </div>
                </div>
              );
            })}

            {/* Tools Link */}
            <div className="surface p-4">
              <h2 className="mb-2 font-semibold">
                {t("lookingForTool.heading")}
              </h2>
              <p className="text-muted-foreground text-sm">
                <Link href="/tools" className="text-primary hover:underline">
                  {t("lookingForTool.description")}
                </Link>
              </p>
            </div>
          </div>

          {/* Contact Form */}
          <div className="order-1 lg:order-2 lg:col-span-3">
            <div className="surface p-4 sm:p-7">
              <h2 className="section-title mb-6">{t("form.heading")}</h2>
              <ContactForm />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
