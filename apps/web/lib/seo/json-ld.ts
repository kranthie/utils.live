import type { ToolMeta } from "@utils-live/tools";
import { pageUrl, siteOrigin } from "@/lib/page-url";
import { getToolCountLabel } from "@/lib/tools/get-tool";

/**
 * SoftwareApplication JSON-LD schema for tool pages.
 */
export interface SoftwareApplicationSchema {
  "@context": "https://schema.org";
  "@type": "SoftwareApplication";
  name: string;
  description: string;
  applicationCategory: "DeveloperApplication";
  operatingSystem: "Any";
  offers: {
    "@type": "Offer";
    price: "0";
    priceCurrency: "USD";
  };
  url: string;
  image: string;
}

/**
 * BreadcrumbList JSON-LD schema.
 */
export interface BreadcrumbListSchema {
  "@context": "https://schema.org";
  "@type": "BreadcrumbList";
  itemListElement: BreadcrumbItem[];
}

/**
 * Single breadcrumb item.
 */
export interface BreadcrumbItem {
  "@type": "ListItem";
  position: number;
  name: string;
  item?: string;
}

/**
 * Website JSON-LD schema.
 */
export interface WebsiteSchema {
  "@context": "https://schema.org";
  "@type": "WebSite";
  name: string;
  description: string;
  url: string;
  potentialAction?: {
    "@type": "SearchAction";
    target: {
      "@type": "EntryPoint";
      urlTemplate: string;
    };
    "query-input": string;
  };
}

/**
 * Organization JSON-LD schema.
 */
export interface OrganizationSchema {
  "@context": "https://schema.org";
  "@type": "Organization";
  name: string;
  url: string;
  logo?: string;
  sameAs?: string[];
}

/**
 * Generate SoftwareApplication JSON-LD for a tool.
 */
export function generateToolJsonLd(
  locale: string,
  tool: Pick<ToolMeta, "id" | "name" | "description">
): SoftwareApplicationSchema {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: tool.name,
    description: tool.description,
    applicationCategory: "DeveloperApplication",
    operatingSystem: "Any",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "USD",
    },
    url: pageUrl(locale, `/tools/${tool.id}`),
    image: `${siteOrigin}/og/${tool.id}.png`,
  };
}

/**
 * Generate BreadcrumbList JSON-LD for a page.
 */
export function generateBreadcrumbJsonLd(
  locale: string,
  items: Array<{ label: string; href?: string }>
): BreadcrumbListSchema {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem" as const,
      position: index + 1,
      name: item.label,
      ...(item.href && { item: pageUrl(locale, item.href) }),
    })),
  };
}

/**
 * Generate Website JSON-LD with search action.
 */
export function generateWebsiteJsonLd(locale: string): WebsiteSchema {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "utils.live",
    description: `${getToolCountLabel()} free online developer tools. JSON formatters, encoders, converters, and more.`,
    url: pageUrl(locale, "/"),
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${pageUrl(locale, "/tools")}?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

/**
 * Generate Organization JSON-LD.
 */
export function generateOrganizationJsonLd(locale: string): OrganizationSchema {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "utils.live",
    url: pageUrl(locale, "/"),
  };
}

/**
 * Generate a breadcrumb path for tool pages.
 */
export function getToolBreadcrumbs(
  category: string,
  categoryName: string,
  toolName: string
): Array<{ label: string; href?: string }> {
  return [
    { label: "Home", href: "/" },
    { label: "Tools", href: "/tools" },
    { label: categoryName, href: `/tools/${category}` },
    { label: toolName },
  ];
}

/**
 * ItemList JSON-LD schema for collection pages (category tool listings).
 */
export interface ItemListSchema {
  "@context": "https://schema.org";
  "@type": "ItemList";
  name: string;
  description: string;
  url: string;
  numberOfItems: number;
  itemListElement: Array<{
    "@type": "ListItem";
    position: number;
    name: string;
    description: string;
    url: string;
  }>;
}

/**
 * Generate ItemList JSON-LD for a category page.
 */
export function generateCategoryItemListJsonLd(
  locale: string,
  categoryId: string,
  categoryName: string,
  categoryDescription: string,
  tools: Array<{ id: string; name: string; description: string }>
): ItemListSchema {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: categoryName,
    description: categoryDescription,
    url: pageUrl(locale, `/tools/${categoryId}`),
    numberOfItems: tools.length,
    itemListElement: tools.slice(0, 20).map((tool, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: tool.name,
      description: tool.description,
      url: pageUrl(locale, `/tools/${tool.id}`),
    })),
  };
}

/**
 * Generate a breadcrumb path for category pages.
 */
export function getCategoryBreadcrumbs(
  categoryName: string
): Array<{ label: string; href?: string }> {
  return [
    { label: "Home", href: "/" },
    { label: "Tools", href: "/tools" },
    { label: categoryName },
  ];
}
