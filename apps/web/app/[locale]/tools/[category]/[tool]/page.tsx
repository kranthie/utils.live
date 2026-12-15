import type { Metadata } from "next";
import { notFound } from "next/navigation";
import {
  setRequestLocale,
  getMessages,
  getTranslations,
} from "next-intl/server";
import type { AbstractIntlMessages } from "next-intl";
import {
  getTool,
  getRelatedTools,
  getCategoryInfo,
  getAllToolCards,
} from "@/lib/tools/get-tool";
import { generateToolJsonLd } from "@/lib/seo/json-ld";
import { getToolSeoDescription } from "@/lib/seo/description-helper";
import { JsonLd } from "@/components/seo/json-ld";
import { Breadcrumb } from "@/components/layout/breadcrumb";
import { LucideIcon } from "@/components/shared/lucide-icon";
import { toolIntro } from "@/lib/tools/tool-intro";
import { ToolPageClient } from "./tool-page-client";
import { Link } from "@/i18n/navigation";
import { allPosts } from "@/lib/blog";
import { pageMetadata } from "@/lib/seo/page-metadata";

interface ToolPageParams {
  locale: string;
  category: string;
  tool: string;
}

interface ToolPageProps {
  params: Promise<ToolPageParams>;
}

/**
 * Generate static params for all tools.
 * This pre-renders all 1400+ tool pages at build time.
 */
export function generateStaticParams(): Array<{
  category: string;
  tool: string;
}> {
  const tools = getAllToolCards();

  return tools.map((tool) => {
    const parts = tool.id.split("/");
    return { category: parts[0] ?? "", tool: parts[1] ?? "" };
  });
}

/**
 * Generate metadata for tool pages.
 */
export async function generateMetadata({
  params,
}: ToolPageProps): Promise<Metadata> {
  const { locale, category, tool: toolSlug } = await params;
  setRequestLocale(locale);
  const toolData = getTool(category, toolSlug);

  if (!toolData) {
    return {
      title: "Tool Not Found",
      description: "The requested tool could not be found.",
    };
  }

  const { meta } = toolData;
  const categoryInfo = getCategoryInfo(category);

  // Use localized tool name/description from messages (fallback to meta)
  const messages = await getMessages();
  const categoryMessages = (
    messages.toolMeta as AbstractIntlMessages | undefined
  )?.[category] as Record<string, Record<string, string>> | undefined;
  const toolMessages = categoryMessages?.[toolSlug];
  const localizedMeta = {
    ...meta,
    name: toolMessages?.name ?? meta.name,
    description: toolMessages?.description ?? meta.description,
  };
  const seoDescription =
    toolMessages?.seoDescription ??
    getToolSeoDescription(localizedMeta, categoryInfo?.name ?? category);

  const localizedName = localizedMeta.name;

  const title =
    toolMessages?.seoTitle ??
    `${localizedName} Online - Free ${categoryInfo?.name ?? category}`;

  return pageMetadata({
    locale,
    path: `/tools/${category}/${toolSlug}`,
    title,
    description: seoDescription,
    keywords: meta.keywords,
    image: `/og/${meta.id}.png`,
  });
}

export default async function ToolPage({
  params,
}: ToolPageProps): Promise<React.ReactElement> {
  const { locale, category, tool: toolSlug } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("tools");
  const toolData = getTool(category, toolSlug);

  if (!toolData) {
    notFound();
  }

  const { meta, ui, inputSchema, optionsSchema, outputSchema, examples } =
    toolData;

  // Resolve localized tool name/description from messages (fallback to meta)
  const messages = await getMessages();
  const categoryMessages = (
    messages.toolMeta as AbstractIntlMessages | undefined
  )?.[category] as Record<string, Record<string, string>> | undefined;
  const toolMessages = categoryMessages?.[toolSlug];
  const toolName = toolMessages?.name ?? meta.name;
  const toolDescription = toolMessages?.description ?? meta.description;

  const guides = allPosts.filter((post) =>
    post.ctaTools.some((link) => link.href === `/tools/${meta.id}`)
  );
  const nav = await getTranslations("common.nav");

  // Get related tools with localized names
  const relatedToolsRaw = getRelatedTools(meta.id);
  const relatedTools = relatedToolsRaw.map((rt) => {
    const [rtCat, rtSlug] = rt.id.split("/");
    const rtMessages = (
      messages.toolMeta as
        | Record<string, Record<string, Record<string, string>>>
        | undefined
    )?.[rtCat ?? ""]?.[rtSlug ?? ""];
    return {
      ...rt,
      name: rtMessages?.name ?? rt.name,
      description: rtMessages?.description ?? rt.description,
    };
  });
  const categoryInfo = getCategoryInfo(category);
  const categoryMetaMessages = messages.categoryMeta as
    | Record<string, Record<string, string>>
    | undefined;
  const localizedCategoryName =
    categoryMetaMessages?.[category]?.name ?? categoryInfo?.name ?? category;

  // Generate breadcrumbs with translated labels
  const breadcrumbs = [
    { label: t("breadcrumbs.home"), href: "/" },
    { label: t("breadcrumbs.tools"), href: "/tools" },
    { label: localizedCategoryName, href: `/tools/${category}` },
    { label: toolName },
  ];

  // Generate JSON-LD
  const jsonLd = generateToolJsonLd(locale, {
    id: meta.id,
    name: toolName,
    description: toolIntro(toolDescription),
  });

  return (
    <>
      <JsonLd data={jsonLd} />

      <div className="flex min-w-0 flex-col gap-4 sm:gap-6">
        {/* Breadcrumb navigation */}
        <Breadcrumb
          locale={locale}
          items={breadcrumbs}
          className="max-sm:[&_li:last-child]:sr-only"
        />

        <div className="min-w-0 space-y-2">
          <div className="flex items-center gap-2.5">
            <span className="bg-brand/10 flex size-9 shrink-0 items-center justify-center rounded-lg text-indigo-700 dark:text-indigo-300">
              <LucideIcon
                name={categoryInfo?.icon ?? "FileCode2"}
                className="size-5"
              />
            </span>
            <h1 className="text-xl font-bold tracking-tight [overflow-wrap:anywhere] sm:text-2xl">
              {toolName}
            </h1>
          </div>
          <p className="text-muted-foreground max-w-4xl text-sm leading-relaxed [overflow-wrap:anywhere] sm:text-base">
            {toolIntro(toolDescription)}
          </p>
        </div>

        {/* Tool interface (client component) */}
        <ToolPageClient
          key={meta.id}
          tool={meta}
          ui={ui}
          inputSchema={inputSchema}
          optionsSchema={optionsSchema}
          outputSchema={outputSchema}
          relatedTools={relatedTools}
          examples={examples}
        />
        {guides.length > 0 && (
          <section aria-labelledby="tool-guides" className="grid gap-2">
            <h2 id="tool-guides" className="text-lg font-semibold">
              {nav("guides")}
            </h2>
            {guides.map((post) => (
              <Link
                key={post.slug}
                href={`/blog/${post.slug}`}
                prefetch={false}
                className="bg-card hover:border-brand/60 focus-visible:ring-brand flex min-h-12 items-center justify-between gap-4 rounded-xl border px-4 py-3 text-sm font-medium transition-colors focus-visible:ring-2"
              >
                <span className="wrap-anywhere">{post.title}</span>
                <span aria-hidden="true">→</span>
              </Link>
            ))}
          </section>
        )}
      </div>
    </>
  );
}
