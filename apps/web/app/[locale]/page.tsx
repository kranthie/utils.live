import type { Metadata } from "next";
import { setRequestLocale, getMessages } from "next-intl/server";
import {
  getCategorySummaries,
  getAllToolCards,
  getToolCount,
  getToolCountLabel,
} from "@/lib/tools/get-tool";
import {
  generateWebsiteJsonLd,
  generateOrganizationJsonLd,
} from "@/lib/seo/json-ld";
import { JsonLdMultiple } from "@/components/seo/json-ld";
import { Header } from "@/components/layout/header";
import { Footer } from "@/components/layout/footer";
import { HomeToolbox } from "@/components/marketing/home-toolbox";
import { ToolDemo } from "@/components/marketing/tool-demo";
import { CategoryShowcase } from "@/components/marketing/category-showcase";
import { FeatureCards } from "@/components/marketing/feature-cards";
import { CTASection } from "@/components/marketing/cta-section";
import { pageMetadata } from "@/lib/seo/page-metadata";

const toolCountLabel = getToolCountLabel();

// Render useful links in the HTML. Load the rest of the catalog on demand.
const shortcuts = [
  "json/formatter",
  "math/prime-factorization",
  "datetime/unix-timestamp",
  "identifiers/uuid-v4-generator",
  "regex/regex-tester",
  "encoding/base64-decode",
  "text/diff",
  "jwt/jwt-decoder",
  "json/validator",
  "color/color-picker",
  "crypto/sha256-hash",
  "datetime/cron-next-runs",
  "encoding/url-encode",
  "encoding/charset-detector",
  "image/exif-remover",
  "math/prime-checker",
];

interface HomePageProps {
  params: Promise<{ locale: string }>;
}

export async function generateMetadata({
  params,
}: HomePageProps): Promise<Metadata> {
  const { locale } = await params;
  setRequestLocale(locale);
  return pageMetadata({
    locale,
    path: "/",
    title: "Free Developer Tools & Utilities",
    description: `${toolCountLabel} free developer tools in one place. JSON formatters, encoders, converters, hash generators, and more. Fast, free, and privacy-focused.`,
  });
}

export default async function HomePage({
  params,
}: HomePageProps): Promise<React.ReactElement> {
  const { locale } = await params;
  setRequestLocale(locale);

  const categories = getCategorySummaries();

  // Resolve localized category names from messages
  const messages = await getMessages();
  const cards = new Map(getAllToolCards().map((tool) => [tool.id, tool]));
  const translated = messages.toolMeta as
    | Record<string, Record<string, { name?: string }>>
    | undefined;
  const quickTools = shortcuts.map((id) => {
    const card = cards.get(id);
    if (!card) throw new Error("Unknown homepage tool " + id);
    const slug = id.slice(card.category.length + 1);
    return {
      id,
      category: card.category,
      name: translated?.[card.category]?.[slug]?.name ?? card.name,
    };
  });
  const categoryMetaMessages = messages.categoryMeta as
    | Record<string, Record<string, string>>
    | undefined;

  // Format categories for the showcase with localized names
  const showcaseCategories = categories.map((c) => ({
    id: c.id,
    name: categoryMetaMessages?.[c.id]?.name ?? c.name,
    icon: c.icon,
    toolCount: c.toolCount,
    href: c.href,
  }));

  // JSON-LD structured data for home page
  const jsonLdItems = [
    generateWebsiteJsonLd(locale),
    generateOrganizationJsonLd(locale),
  ];

  return (
    <div className="flex min-h-screen flex-col">
      <JsonLdMultiple items={jsonLdItems} />
      <Header />

      <main id="main-content" className="flex-1">
        <HomeToolbox
          shortcuts={quickTools}
          categories={showcaseCategories}
          count={getToolCount()}
        />
        <CategoryShowcase categories={showcaseCategories} />
        <ToolDemo toolCount={getToolCount()} />
        <FeatureCards toolCountLabel={toolCountLabel} />
        <CTASection />
      </main>

      <Footer />
    </div>
  );
}
