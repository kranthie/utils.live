import { Link } from "@/i18n/navigation";
import { Wordmark } from "./wordmark";
import { getTranslations } from "next-intl/server";
import { cn } from "@/lib/utils";

interface FooterProps {
  className?: string;
}

const GITHUB_URL = "https://github.com/kranthie/utils.live";

export async function Footer({
  className,
}: FooterProps): Promise<React.ReactElement> {
  const t = await getTranslations("footer");

  const FOOTER_LINKS = {
    product: [
      { label: t("links.allTools"), href: "/tools" },
      { label: (await getTranslations("common.nav"))("guides"), href: "/blog" },
    ],
    company: [
      { label: t("links.about"), href: "/about" },
      { label: t("links.contact"), href: "/contact" },
    ],
    community: [
      { label: t("links.github"), href: GITHUB_URL },
      { label: t("links.reportIssue"), href: `${GITHUB_URL}/issues` },
    ],
  };

  return (
    <footer className={cn("bg-card border-t", className)}>
      <div className="site-width py-8 md:py-12">
        {/* Main footer content */}
        <div className="grid grid-cols-3 gap-x-3 gap-y-6 md:grid-cols-[2fr_repeat(3,1fr)] lg:gap-12">
          {/* Brand column */}
          <div className="col-span-full md:col-span-1">
            <Link href="/" className="mb-4 flex items-center gap-2">
              <Wordmark />
            </Link>
            <p className="text-muted-foreground mb-4 max-w-xs text-sm">
              {t("tagline")}
            </p>
          </div>

          {/* Product links */}
          <div>
            <h2 className="mb-3 text-[13px] font-semibold">
              {t("sections.product")}
            </h2>
            <ul className="md:space-y-2">
              {FOOTER_LINKS.product.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-muted-foreground hover:text-primary inline-flex items-center text-[13px] no-underline transition-colors sm:text-sm"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company links */}
          <div>
            <h2 className="mb-3 text-[13px] font-semibold">
              {t("sections.company")}
            </h2>
            <ul className="md:space-y-2">
              {FOOTER_LINKS.company.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-muted-foreground hover:text-primary inline-flex items-center text-[13px] no-underline transition-colors sm:text-sm"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Community links */}
          <div>
            <h2 className="mb-3 text-[13px] font-semibold">
              {t("sections.community")}
            </h2>
            <ul className="md:space-y-2">
              {FOOTER_LINKS.community.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground hover:text-primary inline-flex items-center text-[13px] no-underline transition-colors sm:text-sm"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </footer>
  );
}
