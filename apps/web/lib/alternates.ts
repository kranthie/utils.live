import { locales, defaultLocale } from "@/i18n/config";
import { pageUrl } from "@/lib/page-url";

/** Use the same canonical and hreflang targets in page metadata and the sitemap. */
export function buildAlternates(
  currentLocale: string,
  path: string
): {
  canonical: string;
  languages: Record<string, string>;
} {
  const languages: Record<string, string> = {};
  for (const locale of locales) languages[locale] = pageUrl(locale, path);
  languages["x-default"] = pageUrl(defaultLocale, path);

  return { canonical: pageUrl(currentLocale, path), languages };
}
