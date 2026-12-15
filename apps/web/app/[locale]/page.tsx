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
import { HeroSection } from "@/components/marketing/hero-section";
import { QuickAccess } from "@/components/marketing/quick-access";
import { ToolDemo } from "@/components/marketing/tool-demo";
import { CategoryShowcase } from "@/components/marketing/category-showcase";
import { FeatureCards } from "@/components/marketing/feature-cards";
import { CTASection } from "@/components/marketing/cta-section";
import { pageMetadata } from "@/lib/seo/page-metadata";

const toolCountLabel = getToolCountLabel();

// Resolve just these shortcuts on the server. The complete catalog stays on demand.
const shortcuts = [
  ["json", "formatter"],
  ["regex", "regex-tester"],
  ["text", "diff"],
  ["jwt", "jwt-decoder"],
  ["datetime", "unix-timestamp"],
  ["encoding", "charset-detector"],
  ["math", "prime-checker"],
  ["identifiers", "uuid-v4-generator"],
] as const;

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
  const quickTools = shortcuts.map(([category, slug]) => {
    const card = cards.get(`${category}/${slug}`);
    if (!card) throw new Error(`Unknown homepage tool ${category}/${slug}`);
    return {
      category,
      icon: card.icon,
      href: card.href,
      name: translated?.[category]?.[slug]?.name ?? card.name,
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
        <HeroSection toolCountLabel={toolCountLabel} />
        <QuickAccess tools={quickTools} count={getToolCount()} />
        <CategoryShowcase categories={showcaseCategories} />
        <ToolDemo toolCount={getToolCount()} />
        <FeatureCards toolCountLabel={toolCountLabel} />
        <CTASection />
      </main>

      <Footer />
    </div>
  );
}
