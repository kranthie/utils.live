import type { Metadata } from "next";
import { buildAlternates } from "@/lib/alternates";
import { siteOrigin } from "@/lib/page-url";

interface PageDetails {
  locale: string;
  path: string;
  title: string;
  description: string;
  keywords?: Metadata["keywords"];
  image?: string;
  publishedAt?: string;
  updatedAt?: string;
}

/** One address and one title for a page, its search listing and shared links. */
export function pageMetadata({
  locale,
  path,
  title,
  description,
  keywords,
  image = "/og/default.png",
  publishedAt,
  updatedAt,
}: PageDetails): Metadata {
  const alternates = buildAlternates(locale, path);
  const fullTitle =
    path === "/" ? `utils.live | ${title}` : `${title} | utils.live`;
  const images = [
    { url: siteOrigin + image, width: 1200, height: 630, alt: title },
  ];
  return {
    title: { absolute: fullTitle },
    description,
    ...(keywords ? { keywords } : {}),
    alternates,
    openGraph: {
      siteName: "utils.live",
      title: fullTitle,
      description,
      url: alternates.canonical,
      images,
      ...(publishedAt
        ? {
            type: "article",
            publishedTime: publishedAt,
            ...(updatedAt ? { modifiedTime: updatedAt } : {}),
          }
        : { type: "website" }),
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images,
    },
  };
}
